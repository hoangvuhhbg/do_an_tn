package com.example.videoservice.service;

import com.example.videoservice.dto.PublishVideoRequest;
import com.example.videoservice.dto.TranscodeResultDTO;
import com.example.videoservice.dto.VideoResponseDTO;
import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.event.VideoCompletedEvent;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import io.minio.*;
import io.minio.http.Method;
import io.minio.messages.Item;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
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

    @PersistenceContext
    private EntityManager entityManager;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MinioClient minioClient;

    @Autowired
    private StringRedisTemplate redisTemplate;

    @Autowired
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private ViewCountService viewCountService;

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
            throw new RuntimeException("Failed to check MinIO bucket: " + e.getMessage());
        }

        String fileName = file.getOriginalFilename();
        if (fileName == null || !fileName.contains(".")) {
            throw new Exception("Invalid file name");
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
                        HttpStatus.NOT_FOUND, "Video not found: " + videoId));

        if (video.getUploader() == null || !userId.equals(video.getUploader().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not the owner of this video");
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

        enqueueTranscodeAfterCommit(videoId);

        VideoResponseDTO response = new VideoResponseDTO();
        response.setVideo(video);
        return response;
    }

    @Transactional(rollbackOn = Exception.class)
    public VideoResponseDTO retryTranscode(String videoId, Long userId) {
        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Video not found: " + videoId));

        if (video.getUploader() == null || !userId.equals(video.getUploader().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not the owner of this video");
        }

        if (!VideoStatus.FAILED.name().equals(video.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Chỉ video FAILED có thể chuyển mã lại");
        }

        try {
            minioClient.statObject(StatObjectArgs.builder()
                    .bucket(rawBucket)
                    .object(video.getObjectKey())
                    .build());
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Không tìm thấy tệp video gốc trên kho lưu trữ để chuyển mã lại");
        }

        video.setStatus(VideoStatus.PROCESSING.name());
        videoRepository.save(video);

        enqueueTranscodeAfterCommit(videoId);

        VideoResponseDTO response = new VideoResponseDTO();
        response.setVideo(video);
        return response;
    }


    @Transactional(rollbackOn = Exception.class)
    public void deleteVideo(String videoId, Long userId, boolean isAdmin) {
        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Video not found: " + videoId));

        boolean isOwner = video.getUploader() != null && userId.equals(video.getUploader().getId());
        if (!isOwner && !isAdmin) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not the owner of this video");
        }

        String objectKey = video.getObjectKey();
        String thumbnailUrl = video.getThumbnailUrl();

        entityManager.createQuery("DELETE FROM Comment c WHERE c.video.id = :id").setParameter("id", videoId).executeUpdate();
        entityManager.createQuery("DELETE FROM Like l WHERE l.video.id = :id").setParameter("id", videoId).executeUpdate();
        entityManager.createQuery("DELETE FROM Notification n WHERE n.video.id = :id").setParameter("id", videoId).executeUpdate();
        entityManager.createQuery("DELETE FROM PlaylistItem p WHERE p.video.id = :id").setParameter("id", videoId).executeUpdate();
        entityManager.createQuery("DELETE FROM Violation v WHERE v.video.id = :id").setParameter("id", videoId).executeUpdate();
        entityManager.createQuery("DELETE FROM WatchHistory w WHERE w.video.id = :id").setParameter("id", videoId).executeUpdate();
        videoRepository.delete(video);

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                cleanupVideoFiles(videoId, objectKey, thumbnailUrl);
            }
        });
        log.info("Đã xóa video ID {} bởi user {}", videoId, userId);
    }

    private void cleanupVideoFiles(String videoId, String objectKey, String thumbnailUrl) {
        // 1. Xóa file raw (nếu còn ở DRAFT/PROCESSING/FAILED)
        String rawKey = (objectKey != null && !objectKey.endsWith(".m3u8")) ? objectKey : (videoId + ".mp4");
        deleteObject(rawBucket, rawKey);

        // 2. Chỉ xóa thư mục HLS nếu objectKey thuộc chính video này (tránh xóa file dùng chung của video mẫu)
        if (objectKey != null && objectKey.startsWith(videoId + "/")) {
            try {
                Iterable<Result<Item>> objects = minioClient.listObjects(
                        ListObjectsArgs.builder().bucket(hlsBucket).prefix(videoId + "/").recursive(true).build());
                for (Result<Item> res : objects) {
                    deleteObject(hlsBucket, res.get().objectName());
                }
            } catch (Exception e) {
                log.warn("Không thể liệt kê file HLS để xóa cho video {}: {}", videoId, e.getMessage());
            }
        }

        if (thumbnailUrl != null && thumbnailUrl.contains("/" + thumbnailBucket + "/")) {
            deleteObject(thumbnailBucket, videoId);
        }
    }

    private void deleteObject(String bucket, String objectName) {
        try {
            minioClient.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(objectName).build());
        } catch (Exception e) {
            log.warn("Không thể xóa object {}/{}: {}", bucket, objectName, e.getMessage());
        }
    }

    private void enqueueTranscodeAfterCommit(String videoId) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                try {
                    redisTemplate.opsForList().leftPush(TRANSCODING_QUEUE, videoId);
                    log.info("Đã đẩy video {} (PROCESSING) vào hàng đợi {}", videoId, TRANSCODING_QUEUE);
                } catch (Exception e) {
                    log.error("Không đẩy được video {} vào hàng đợi {}: {}", videoId, TRANSCODING_QUEUE, e.getMessage(), e);
                }
            }
        });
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

        if (VideoStatus.BLOCKED.name().equals(video.getStatus())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "Video not found: " + videoId);
        }

        videoResponseDTO.setVideo(video);
        long pending = viewCountService.getPendingViews(java.util.List.of(videoId)).getOrDefault(videoId, 0L);
        videoResponseDTO.setViewCount(video.getViewCount() + pending);

        if ("COMPLETED".equals(video.getStatus())) {
            String publicUrl = String.format("%s/%s/%s", minioEndpoint, hlsBucket, video.getObjectKey());
            videoResponseDTO.setUrl(publicUrl);
        }

        return videoResponseDTO;
    }

    @Transactional(rollbackOn = Exception.class)
    public void updateTranscodeResult(String videoId, TranscodeResultDTO result) {
        boolean completed = VideoStatus.COMPLETED.name().equals(result.getStatus());
        int updated = videoRepository.updateTranscodeResult(videoId, result.getStatus(),
                completed ? result.getObjectKey() : null,
                completed ? result.getDurationSeconds() : null,
                LocalDateTime.now());
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found: " + videoId);
        }
        if (completed) {
            eventPublisher.publishEvent(new VideoCompletedEvent(videoId));
        }
        log.info("Đã cập nhật trạng thái video {} thành {}", videoId, result.getStatus());
    }
    private String saveThumbnail(String videoId, MultipartFile file) {
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_IMAGE_TYPES.contains(contentType.toLowerCase())) {
            throw new IllegalArgumentException("Only JPG, PNG or WEBP images are supported.");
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
            throw new RuntimeException("Failed to save thumbnail to MinIO for video " + videoId, e);
        }
    }
}