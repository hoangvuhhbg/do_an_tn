package com.example.transcodingworker.service;

import com.example.transcodingworker.dto.TranscodeResultDTO;
import io.minio.*;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.file.*;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
public class TranscodingWorkerService {

    private final StringRedisTemplate redisTemplate;

    @Autowired
    private final MinioClient minioClient;

    private final RestClient.Builder restClientBuilder;

    @Value("${minio.bucket.raw:raw-videos}")
    private String rawBucket;

    @Value("${minio.bucket.hls:hls-videos}")
    private String hlsBucket;

    @Value("${services.video.url:http://localhost:8082}")
    private String videoServiceUrl;

    private static final String QUEUE_KEY = "transcoding:queue";
    private final ExecutorService workerExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean running = true;

    private record VideoMeta(int height, Integer durationSeconds, boolean hasAudio) {}
    private record Rendition(String name, int height, String maxrate, String bufsize, String audioBitrate, int crf) {}

    @PostConstruct
    public void startWorker() {
        workerExecutor.submit(() -> {
            log.info("Transcoding Worker đã khởi động và đang lắng nghe hàng đợi '{}'...", QUEUE_KEY);
            while (running && !Thread.currentThread().isInterrupted()) {
                try {
                    String videoId = redisTemplate.opsForList().rightPop(QUEUE_KEY, Duration.ofSeconds(5));
                    if (videoId != null) {
                        processVideo(videoId);
                    }
                } catch (Exception e) {
                    log.error("Lỗi khi đọc hàng đợi Redis: {}", e.getMessage());
                    try {
                        Thread.sleep(3000);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                    }
                }
            }
        });
    }

    @PreDestroy
    public void stopWorker() {
        running = false;
        workerExecutor.shutdownNow();
    }

    private void processVideo(String videoId) {
        log.info("Bắt đầu chuyển mã video ID: {}", videoId);
        Path tempDir = Paths.get(System.getProperty("java.io.tmpdir"), "transcode_" + videoId);
        Path rawFilePath = tempDir.resolve("input_raw.mp4");
        Path hlsOutputDir = tempDir.resolve("hls");

        try {
            Files.createDirectories(hlsOutputDir);
            //download file
            String rawObjectName = videoId + ".mp4";
            downloadFromMinio(rawBucket, rawObjectName, rawFilePath);

            // Đọc thông tin file
            VideoMeta meta = probeVideoInfo(rawFilePath);

            runFfmpegTranscode(rawFilePath, hlsOutputDir, meta);
            ensureBucketExists(hlsBucket);
            uploadDirectoryToMinio(hlsOutputDir, hlsBucket, videoId);

            // Báo sang videoservice cập nhật trạng thái COMPLETED và objectKey trỏ tới master.m3u8
            String hlsObjectKey = videoId + "/master.m3u8";
            notifyVideoService(videoId, new TranscodeResultDTO("COMPLETED", hlsObjectKey, meta.durationSeconds()));

            deleteFromMinio(rawBucket, rawObjectName);
            log.info("Hoàn tất chuyển mã đa độ phân giải video ID: {}", videoId);

        } catch (Exception e) {
            log.error("Chuyển mã thất bại cho video ID {}: {}", videoId, e.getMessage(), e);
            notifyVideoService(videoId, new TranscodeResultDTO("FAILED", null, null, toUserFriendlyReason(e)));
        } finally {
            cleanupLocalDirectory(tempDir);
        }
    }

    private void notifyVideoService(String videoId, TranscodeResultDTO payload) {
        try {
            RestClient restClient = restClientBuilder.baseUrl(videoServiceUrl).build();
            restClient.patch()
                    .uri("/api/v1/videos/{videoId}/transcode-result", videoId)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Đã cập nhật trạng thái {} cho video {} sang videoservice", payload.getStatus(), videoId);
        } catch (Exception e) {
            log.error("Không thể gọi API cập nhật trạng thái sang videoservice cho video {}: {}", videoId, e.getMessage());
        }
    }

    private void ensureBucketExists(String bucket) throws Exception {
        boolean exists = minioClient.bucketExists(BucketExistsArgs.builder().bucket(bucket).build());
        if (!exists) {
            minioClient.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
        }
    }

    private void downloadFromMinio(String bucket, String objectName, Path destination) throws Exception {
        try (InputStream is = minioClient.getObject(
                GetObjectArgs.builder()
                        .bucket(bucket)
                        .object(objectName)
                        .build())) {
            Files.copy(is, destination, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private VideoMeta probeVideoInfo(Path inputFile) {
        int height = 720;
        Integer durationSeconds = null;
        boolean hasAudio = false;
        try {
            Process p = new ProcessBuilder(
                    "ffprobe", "-v", "error",
                    "-select_streams", "v:0",
                    "-show_entries", "stream=height:format=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1",
                    inputFile.toAbsolutePath().toString()
            ).redirectErrorStream(true).start();

            List<String> lines;
            try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                lines = r.lines().filter(s -> !s.isBlank()).toList();
            }
            if (p.waitFor() == 0 && lines.size() >= 2) {
                height = Integer.parseInt(lines.get(0).trim());
                durationSeconds = (int) Math.round(Double.parseDouble(lines.get(1).trim()));
            }

            Process audioProbe = new ProcessBuilder(
                    "ffprobe", "-v", "error",
                    "-select_streams", "a:0",
                    "-show_entries", "stream=index",
                    "-of", "default=noprint_wrappers=1:nokey=1",
                    inputFile.toAbsolutePath().toString()
            ).redirectErrorStream(true).start();
            try (BufferedReader ar = new BufferedReader(new InputStreamReader(audioProbe.getInputStream()))) {
                hasAudio = ar.lines().anyMatch(s -> !s.isBlank());
            }
            audioProbe.waitFor();
            log.info("Thông số video gốc: {}p, thời lượng {} giây, có âm thanh: {}", height, durationSeconds, hasAudio);
        } catch (Exception e) {
            log.warn("Lỗi chạy ffprobe: {}", e.getMessage());
        }
        return new VideoMeta(height, durationSeconds, hasAudio);
    }

    private void runFfmpegTranscode(Path inputFile, Path outputDir, VideoMeta meta) throws Exception {
        int sourceHeight = meta.height();
        boolean hasAudio = meta.hasAudio();
        List<Rendition> allProfiles = List.of(
                new Rendition("1080p", 1080, "5000k", "7500k", "192k", 22),
                new Rendition("720p",  720,  "2800k", "4200k", "128k", 23),
                new Rendition("480p",  480,  "1400k", "2100k", "96k",  24),
                new Rendition("360p",  360,  "800k",  "1200k", "64k",  25)
        );

        List<Rendition> targets = allProfiles.stream()
                .filter(r -> r.height() <= sourceHeight)
                .toList();

        if (targets.isEmpty()) {
            targets = List.of(new Rendition(sourceHeight + "p", sourceHeight, "600k", "900k", "64k", 25));
        }

        int count = targets.size();
        StringBuilder filterComplex = new StringBuilder();
        StringBuilder varStreamMap = new StringBuilder();

        if (count == 1) {
            Rendition r = targets.get(0);
            Files.createDirectories(outputDir.resolve(r.name()));
            filterComplex.append("[0:v]scale=-2:").append(r.height()).append("[v0]");
            varStreamMap.append(hasAudio ? "v:0,a:0,name:" : "v:0,name:").append(r.name());
        } else {
            filterComplex.append("[0:v]split=").append(count);
            for (int i = 0; i < count; i++) {
                filterComplex.append("[vin").append(i).append("]");
            }
            filterComplex.append(";");

            for (int i = 0; i < count; i++) {
                Rendition r = targets.get(i);
                Files.createDirectories(outputDir.resolve(r.name()));
                filterComplex.append("[vin").append(i).append("]scale=-2:").append(r.height()).append("[v").append(i).append("]");
                if (i < count - 1) filterComplex.append(";");

                varStreamMap.append("v:").append(i);
                if (hasAudio) {
                    varStreamMap.append(",a:").append(i);
                }
                varStreamMap.append(",name:").append(r.name());
                if (i < count - 1) varStreamMap.append(" ");
            }
        }

        List<String> ffmpegCmd = new ArrayList<>(List.of(
                "ffmpeg", "-y",
                "-i", inputFile.toAbsolutePath().toString(),
                "-filter_complex", filterComplex.toString()
        ));

        for (int i = 0; i < count; i++) {
            Rendition r = targets.get(i);
            ffmpegCmd.addAll(List.of(
                    "-map", "[v" + i + "]",
                    "-c:v:" + i, "libx264", "-preset", "veryfast", "-crf", String.valueOf(r.crf()),
                    "-maxrate:v:" + i, r.maxrate(), "-bufsize:v:" + i, r.bufsize()
            ));
            if (hasAudio) {
                ffmpegCmd.addAll(List.of(
                        "-map", "0:a",
                        "-c:a:" + i, "aac", "-b:a:" + i, r.audioBitrate()
                ));
            }
        }

        ffmpegCmd.addAll(List.of(
                "-f", "hls",
                "-hls_time", "5",
                "-hls_playlist_type", "vod",
                "-hls_flags", "independent_segments",
                "-master_pl_name", "master.m3u8",
                "-var_stream_map", varStreamMap.toString(),
                "-hls_segment_filename", outputDir.toAbsolutePath() + "/%v/segment_%03d.ts",
                outputDir.toAbsolutePath() + "/%v/playlist.m3u8"
        ));

        ProcessBuilder pb = new ProcessBuilder(ffmpegCmd);
        pb.redirectErrorStream(true);
        Process process = pb.start();

        List<String> tailLogs = new ArrayList<>();
        Thread logThread = new Thread(() -> {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    log.debug("[FFmpeg] {}", line);
                    synchronized (tailLogs) {
                        if (tailLogs.size() >= 3) tailLogs.remove(0);
                        tailLogs.add(line);
                    }
                }
            } catch (IOException e) {
                log.warn("Lỗi đọc luồng log FFmpeg: {}", e.getMessage());
            }
        });
        logThread.start();

        int exitCode = process.waitFor();
        logThread.join();

        if (exitCode != 0) {
            String detail = String.join(" | ", tailLogs);
            log.error("FFmpeg chi tiết lỗi (exit {}): {}", exitCode, detail);
            throw new TranscodeProcessException("FFmpeg failed with exit code " + exitCode);
        }
    }

    private void uploadDirectoryToMinio(Path sourceDir, String bucket, String targetPrefix) throws Exception {
        try (Stream<Path> paths = Files.walk(sourceDir)) {
            for (Path filePath : paths.filter(Files::isRegularFile).toList()) {
                String relativePath = sourceDir.relativize(filePath).toString().replace("\\", "/");
                String objectName = targetPrefix + "/" + relativePath;
                String contentType = relativePath.endsWith(".m3u8")
                        ? "application/vnd.apple.mpegurl"
                        : "video/MP2T";

                minioClient.uploadObject(
                        UploadObjectArgs.builder()
                                .bucket(bucket)
                                .object(objectName)
                                .filename(filePath.toAbsolutePath().toString())
                                .contentType(contentType)
                                .build()
                );
            }
        }
    }

    private void deleteFromMinio(String bucket, String objectName) {
        try {
            minioClient.removeObject(
                    RemoveObjectArgs.builder()
                            .bucket(bucket)
                            .object(objectName)
                            .build()
            );
        } catch (Exception e) {
            log.warn("Không thể xóa file raw {}/{}: {}", bucket, objectName, e.getMessage());
        }
    }

    private void cleanupLocalDirectory(Path dir) {
            if (Files.exists(dir)) {
                try (Stream<Path> walk = Files.walk(dir)) {
                    walk.sorted(Comparator.reverseOrder())
                            .map(Path::toFile)
                            .forEach(File::delete);
            } catch (IOException e) {
                log.warn("Không thể xóa thư mục tạm {}: {}", dir, e.getMessage());
            }
        }
    }

    /** Chuyển lỗi kỹ thuật sang thông báo an toàn cho người dùng (không lộ IP, đường dẫn, stack trace). */
    private static String toUserFriendlyReason(Throwable e) {
        if (e instanceof TranscodeProcessException) {
            return "Video transcoding failed. Please try a different file or retry.";
        }
        String msg = e.getMessage() != null ? e.getMessage().toLowerCase() : "";
        if (msg.contains("ffprobe") || msg.contains("luồng video") || msg.contains("không hợp lệ")) {
            return "Invalid or corrupted video file.";
        }
        Throwable cur = e;
        while (cur != null) {
            if (cur instanceof java.net.ConnectException
                    || cur instanceof java.net.UnknownHostException
                    || cur instanceof java.net.SocketTimeoutException
                    || cur.getClass().getName().startsWith("io.minio.errors.")) {
                return "Could not connect to storage server. Please retry later.";
            }
            cur = cur.getCause();
        }
        return "Video processing failed. Please try again later.";
    }

    private static class TranscodeProcessException extends RuntimeException {
        TranscodeProcessException(String message) {
            super(message);
        }
    }
}