package com.example.videoservice.service;

import com.example.videoservice.dto.TranscodeResultDTO;
import com.example.videoservice.dto.VideoResponseDTO;
import com.example.videoservice.entity.Video;
import com.example.videoservice.repository.VideoRepository;
import io.minio.*;
import io.minio.http.Method;
import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.concurrent.TimeUnit;

@Service
@Slf4j
public class VideoService {

    @Autowired
    private VideoRepository videoRepository;

    @Autowired
    private MinioClient minioClient;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Value("${minio.bucket.raw}")
    private String rawBucket;

    @Value("${minio.bucket.hls}")
    private String hlsBucket;

    private static final String TRANSCODING_QUEUE = "transcoding:queue";

    @Transactional(rollbackOn = Exception.class)
    public String uploadVideo(MultipartFile file) throws Exception {
        // 1. Kiểm tra và tạo bucket raw nếu chưa tồn tại
        try {
            boolean bucketExists = minioClient.bucketExists(BucketExistsArgs.builder().bucket(rawBucket).build());
            if (!bucketExists) {
                minioClient.makeBucket(MakeBucketArgs.builder().bucket(rawBucket).build());
            }
        } catch (Exception e) {
            throw new RuntimeException("Lỗi kiểm tra bucket MinIO: " + e.getMessage());
        }

        String fileName = file.getOriginalFilename();
        if (fileName == null || !fileName.contains(".")) {
            throw new Exception("Tên tệp không hợp lệ");
        }

        String extension = fileName.substring(fileName.lastIndexOf(".")).toLowerCase();
        if (!extension.equals(".mp4")) {
            throw new Exception("File type not supported");
        }

        String videoId = generateKey();
        String rawObjectKey = videoId + extension;

        // 2. Lưu thông tin video
        Video video = new Video();
        video.setId(videoId);
        video.setObjectKey(rawObjectKey);
        video.setTitle(fileName);
        video.setStatus("PENDING");
        videoRepository.save(video);

        // 3. Tải file video gốc
        log.info("Upload to bucket: {}", rawBucket);
        minioClient.putObject(
                PutObjectArgs.builder()
                        .bucket(rawBucket)
                        .object(rawObjectKey)
                        .stream(file.getInputStream(), file.getSize(), -1)
                        .contentType(file.getContentType())
                        .build()
        );

        // 4. Đẩy videoId vào task queue
        redisTemplate.opsForList().leftPush(TRANSCODING_QUEUE, videoId);
        log.info("Đã đẩy video ID {} vào hàng đợi {}", videoId, TRANSCODING_QUEUE);

        return videoId;
    }

    String generateKey() {
        byte[] randomBytes = new byte[8];
        new java.security.SecureRandom().nextBytes(randomBytes);
        return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    public VideoResponseDTO findByVideoId(String videoId) {
        VideoResponseDTO videoResponseDTO = new VideoResponseDTO();
        try {
            Video video = videoRepository.findById(videoId)
                    .orElseThrow(() -> new RuntimeException("Video not found: " + videoId));
            videoResponseDTO.setVideo(video);

            // Chỉ tạo link xem HLS khi video đã chuyển mã xong
            if ("COMPLETED".equals(video.getStatus())) {
                videoResponseDTO.setUrl(getPresignedUrl(hlsBucket, video.getObjectKey()));
            }
        } catch (Exception e) {
            throw new RuntimeException(e.getMessage());
        }
        return videoResponseDTO;
    }

    @Transactional(rollbackOn = Exception.class)
    public void updateTranscodeResult(String videoId, TranscodeResultDTO result) {
        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new RuntimeException("Video not found: " + videoId));

        video.setStatus(result.getStatus());

        if ("COMPLETED".equals(result.getStatus()) && result.getObjectKey() != null) {
            video.setObjectKey(result.getObjectKey());
        }

        videoRepository.save(video);
        log.info("Đã cập nhật trạng thái video {} thành {}", videoId, result.getStatus());
    }
    private String getPresignedUrl(String targetBucket, String objectKey) {
        try {
            return minioClient.getPresignedObjectUrl(
                    GetPresignedObjectUrlArgs.builder()
                            .method(Method.GET)
                            .bucket(targetBucket)
                            .object(objectKey)
                            .expiry(1, TimeUnit.HOURS)
                            .build()
            );
        } catch (Exception e) {
            throw new RuntimeException(e.getMessage());
        }
    }
}