package com.example.videoservice.service;

import com.example.videoservice.dto.PublishVideoRequest;
import com.example.videoservice.dto.TranscodeResultDTO;
import com.example.videoservice.dto.VideoResponseDTO;
import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.recommendation.event.VideoCompletedEvent;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import io.minio.*;
import io.minio.http.Method;
import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.concurrent.TimeUnit;

@Service
@Slf4j
public class VideoService {

    @Autowired
    private VideoRepository videoRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MinioClient minioClient;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Value("${minio.bucket.raw}")
    private String rawBucket;

    @Value("${minio.bucket.hls}")
    private String hlsBucket;

    @Value("${minio.bucket.thumbnail:thumbnails}")
    private String thumbnailBucket;

    @Value("${minio.endpoint}")
    private String minioEndpoint;

    private static final String TRANSCODING_QUEUE = "transcoding:queue";

    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
            "image/jpeg", "image/png", "image/webp"
    );

    @Transactional(rollbackOn = Exception.class)
    public String uploadRawVideo(MultipartFile file, Long uploaderId) throws Exception {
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
        video.setStatus(VideoStatus.DRAFT.name());
        video.setUploader(userRepository.getReferenceById(uploaderId));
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
        return videoId;
    }
    @Transactional(rollbackOn = Exception.class)
    public VideoResponseDTO publishVideo(PublishVideoRequest request, MultipartFile thumbnailFile, Long userId) {
        String videoId = request.getVideoId().trim();

        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Không tìm thấy video: " + videoId));

        if (video.getUploader() == null || !userId.equals(video.getUploader().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không phải chủ của video này");
        }

        if (!VideoStatus.DRAFT.name().equals(video.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Wrong video status");
        }

        video.setTitle(request.getTitle().trim());
        video.setDescription(request.getDescription());
        video.setGenre(request.getGenre());
        video.setStatus(VideoStatus.PROCESSING.name());
        if (thumbnailFile != null && !thumbnailFile.isEmpty()) {
            String thumbnailUrl = saveThumbnail(video.getId(), thumbnailFile);
            video.setThumbnailUrl(thumbnailUrl);
        }
        videoRepository.save(video);

        // Đẩy videoId vào hàng đợi SAU KHI commit: nếu đẩy ngay, worker có thể đọc video trước khi
        // title/description/genre/PROCESSING được ghi xuống DB (hoặc publish bị rollback mà worker vẫn chạy).
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                try {
                    redisTemplate.opsForList().leftPush(TRANSCODING_QUEUE, videoId);
                    log.info("Đã xuất bản video ID {} (PROCESSING) và đẩy vào hàng đợi {}", videoId, TRANSCODING_QUEUE);
                } catch (Exception e) {
                    // DB đã commit (PROCESSING) nhưng không vào được hàng đợi: video kẹt ở PROCESSING, cần đẩy lại tay
                    log.error("Không đẩy được video {} vào hàng đợi {}: {}", videoId, TRANSCODING_QUEUE, e.getMessage(), e);
                }
            }
        });

        VideoResponseDTO response = new VideoResponseDTO();
        response.setVideo(video);
        return response;
    }
    String generateKey() {
        byte[] randomBytes = new byte[8];
        new java.security.SecureRandom().nextBytes(randomBytes);
        return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    public VideoResponseDTO findByVideoId(String videoId) {
        VideoResponseDTO videoResponseDTO = new VideoResponseDTO();
        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new RuntimeException("Video not found: " + videoId));

        // Video bị khóa do vi phạm: người xem thường coi như không tồn tại (admin xem qua API vi phạm)
        if (VideoStatus.BLOCKED.name().equals(video.getStatus())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "Video not found: " + videoId);
        }

        videoResponseDTO.setVideo(video);

        if ("COMPLETED".equals(video.getStatus())) {
            // Ghép từ objectKey (không phải từ id): video mẫu dùng chung file HLS của một video khác
            String publicUrl = String.format("%s/%s/%s", minioEndpoint, hlsBucket, video.getObjectKey());
            videoResponseDTO.setUrl(publicUrl);
        }

        return videoResponseDTO;
    }

    @Transactional(rollbackOn = Exception.class)
    public void updateTranscodeResult(String videoId, TranscodeResultDTO result) {
        boolean completed = VideoStatus.COMPLETED.name().equals(result.getStatus());
        // Câu UPDATE đúng 4 cột (status, objectKey, durationSeconds, updatedAt), không save() cả entity:
        // tránh ghi đè title/description/genre bằng bản đọc cũ (xem VideoRepository.updateTranscodeResult)
        int updated = videoRepository.updateTranscodeResult(videoId, result.getStatus(),
                completed ? result.getObjectKey() : null,
                completed ? result.getDurationSeconds() : null,
                LocalDateTime.now());
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy video: " + videoId);
        }
        if (completed) {
            // Module gợi ý: sau khi commit sẽ gọi FastAPI tạo embedding (xem recommendation.service.EmbeddingListener)
            eventPublisher.publishEvent(new VideoCompletedEvent(videoId));
        }
        log.info("Đã cập nhật trạng thái video {} thành {}", videoId, result.getStatus());
    }
    private String saveThumbnail(String videoId, MultipartFile file) {
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_IMAGE_TYPES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException("Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WEBP.");
        }
        String objectKey = videoId;
        try (InputStream is = file.getInputStream()) {
            boolean bucketExists = minioClient.bucketExists(
                    BucketExistsArgs.builder().bucket(thumbnailBucket).build()
            );
            if (!bucketExists) {
                minioClient.makeBucket(MakeBucketArgs.builder().bucket(thumbnailBucket).build());
            }

            minioClient.putObject(
                    PutObjectArgs.builder()
                            .bucket(thumbnailBucket)
                            .object(objectKey)
                            .stream(is, file.getSize(), -1)
                            .contentType(contentType)
                            .build()
            );

            String base = minioEndpoint.endsWith("/")
                    ? minioEndpoint.substring(0, minioEndpoint.length() - 1)
                    : minioEndpoint;
            return base + "/" + thumbnailBucket + "/" + objectKey;
        } catch (Exception e) {
            throw new RuntimeException("Lỗi khi lưu thumbnail lên MinIO cho video " + videoId, e);
        }
    }
}