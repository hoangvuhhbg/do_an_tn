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
import java.util.Comparator;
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

            // 1. Báo sang videoservice cập nhật trạng thái PROCESSING
            notifyVideoService(videoId, new TranscodeResultDTO("PROCESSING", null));

            // 2. Tải tệp gốc từ bucket raw-videos về thư mục tạm
            String rawObjectName = videoId + ".mp4";
            downloadFromMinio(rawBucket, rawObjectName, rawFilePath);

            // 2b. Đọc thời lượng thật của file bằng ffprobe (lỗi thì null, không làm hỏng transcode)
            Integer durationSeconds = probeDurationSeconds(rawFilePath);

            // 3. Chạy FFmpeg chuyển mã sang HLS
            runFfmpegTranscode(rawFilePath, hlsOutputDir);

            // 4. Đảm bảo bucket hls-videos tồn tại rồi đẩy toàn bộ file HLS lên
            ensureBucketExists(hlsBucket);
            uploadDirectoryToMinio(hlsOutputDir, hlsBucket, videoId);

            // 5. Báo sang videoservice cập nhật trạng thái COMPLETED và objectKey mới
            String hlsObjectKey = videoId + "/playlist.m3u8";
            notifyVideoService(videoId, new TranscodeResultDTO("COMPLETED", hlsObjectKey, durationSeconds));

            // 6. Xóa file gốc trên bucket raw-videos để giải phóng dung lượng
            deleteFromMinio(rawBucket, rawObjectName);

            log.info("Hoàn tất chuyển mã video ID: {}", videoId);

        } catch (Exception e) {
            log.error("Chuyển mã thất bại cho video ID {}: {}", videoId, e.getMessage(), e);
            notifyVideoService(videoId, new TranscodeResultDTO("FAILED", null));
        } finally {
            // 7. Luôn dọn dẹp thư mục tạm cục bộ trên máy Worker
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

    /** Thời lượng file (giây, làm tròn) bằng ffprobe; trả null nếu lỗi. */
    private Integer probeDurationSeconds(Path inputFile) {
        try {
            Process p = new ProcessBuilder("ffprobe", "-v", "error", "-show_entries", "format=duration",
                    "-of", "csv=p=0", inputFile.toAbsolutePath().toString())
                    .redirectErrorStream(true).start();
            String out;
            try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                out = r.readLine();
            }
            if (p.waitFor() != 0 || out == null) {
                log.warn("ffprobe không đọc được thời lượng {}: {}", inputFile, out);
                return null;
            }
            int seconds = (int) Math.round(Double.parseDouble(out.trim()));
            log.info("Thời lượng video: {} giây", seconds);
            return seconds;
        } catch (Exception e) {
            log.warn("Lỗi chạy ffprobe: {}", e.getMessage());
            return null;
        }
    }

    private void runFfmpegTranscode(Path inputFile, Path outputDir) throws Exception {
        String[] ffmpegCmd = {
                "ffmpeg",
                "-y",
                "-i", inputFile.toAbsolutePath().toString(),
                "-hls_time", "5",
                "-hls_list_size", "0",
                "-hls_segment_filename", outputDir.resolve("segment_%03d.ts").toAbsolutePath().toString(),
                "-c:v", "libx264",
                "-preset", "veryfast",
                "-c:a", "aac",
                outputDir.resolve("playlist.m3u8").toAbsolutePath().toString()
        };

        ProcessBuilder pb = new ProcessBuilder(ffmpegCmd);
        pb.redirectErrorStream(true);
        Process process = pb.start();

        Thread logThread = new Thread(() -> {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    log.debug("[FFmpeg] {}", line);
                }
            } catch (IOException e) {
                log.warn("Lỗi đọc luồng log FFmpeg: {}", e.getMessage());
            }
        });
        logThread.start();

        int exitCode = process.waitFor();
        logThread.join();

        if (exitCode != 0) {
            throw new RuntimeException("FFmpeg kết thúc với mã lỗi: " + exitCode);
        }
    }

    private void uploadDirectoryToMinio(Path sourceDir, String bucket, String targetPrefix) throws Exception {
        try (Stream<Path> paths = Files.walk(sourceDir)) {
            for (Path filePath : paths.filter(Files::isRegularFile).toList()) {
                String fileName = filePath.getFileName().toString();
                String objectName = targetPrefix + "/" + fileName;
                String contentType = fileName.endsWith(".m3u8")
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
}