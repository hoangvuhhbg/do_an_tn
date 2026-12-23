package com.example.videoservice.service;

import com.example.videoservice.dto.PublishVideoRequest;
import com.example.videoservice.dto.TranscodeResultDTO;
import com.example.videoservice.dto.VideoResponseDTO;
import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.entity.ViolationStatus;
import com.example.videoservice.event.VideoCompletedEvent;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import com.example.videoservice.repository.ViolationRepository;
import io.minio.*;
import io.minio.http.Method;
import io.minio.messages.Item;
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
    private ViolationRepository violationRepository;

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
            throw new Exception("Only MP4 files are accepted");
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

    /** Chủ video đưa video FAILED vào hàng đợi transcode lần nữa (file gốc vẫn còn khi transcode lỗi). */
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
                    "Only failed videos can be transcoded again");
        }

        try {
            minioClient.statObject(StatObjectArgs.builder()
                    .bucket(rawBucket)
                    .object(video.getObjectKey())
                    .build());
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "The source file no longer exists, please upload the video again");
        }

        video.setStatus(VideoStatus.PROCESSING.name());
        video.setFailReason(null);
        videoRepository.save(video);

        enqueueTranscodeAfterCommit(videoId);

        VideoResponseDTO response = new VideoResponseDTO();
        response.setVideo(video);
        return response;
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

    /**
     * Chủ video xóa video của mình: xóa mềm (status DELETED), giữ bản ghi để không mất báo cáo vi phạm,
     * lượt xem, bình luận. Mọi danh sách, tìm kiếm, gợi ý chỉ lấy COMPLETED nên video biến mất ngay.
     * File trên MinIO được xóa sau khi commit.
     * Không có / đã xóa → 404, không phải chủ → 403, đang bị khóa do vi phạm hoặc còn báo cáo chờ xử lý → 409 (giữ bằng chứng).
     */
    @Transactional(rollbackOn = Exception.class)
    public void deleteVideo(String videoId, Long userId) {
        Video video = videoRepository.findById(videoId)
                .filter(v -> !VideoStatus.DELETED.name().equals(v.getStatus()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found: " + videoId));

        if (video.getUploader() == null || !userId.equals(video.getUploader().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not the owner of this video");
        }
        if (VideoStatus.BLOCKED.name().equals(video.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This video was blocked for a content violation and cannot be deleted");
        }
        // xóa sẽ dọn luôn file, admin không còn gì để xem lại
        if (violationRepository.existsByVideo_IdAndStatus(videoId, ViolationStatus.PENDING)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This video has a pending report and cannot be deleted until it is reviewed");
        }

        video.setStatus(VideoStatus.DELETED.name());
        videoRepository.save(video);
        deleteFilesAfterCommit(video.getId(), video.getObjectKey());
        log.info("User {} đã xóa video {}", userId, videoId);
    }

    /** Sau khi commit thì xóa file gốc, ảnh thumbnail và thư mục HLS của video; lỗi chỉ ghi log. */
    private void deleteFilesAfterCommit(String videoId, String objectKey) {
        // video khác (video mẫu) còn dùng chung file HLS thì giữ lại thư mục HLS
        boolean hlsShared = objectKey != null && videoRepository.countByObjectKeyAndIdNot(objectKey, videoId) > 0;
        Runnable task = () -> {
            removeQuietly(rawBucket, videoId + ".mp4");
            removeQuietly(thumbnailBucket, videoId);
            if (hlsShared) {
                log.info("Giữ thư mục HLS {}/ vì video khác còn dùng chung", videoId);
                return;
            }
            try {
                for (Result<Item> r : minioClient.listObjects(ListObjectsArgs.builder()
                        .bucket(hlsBucket).prefix(videoId + "/").recursive(true).build())) {
                    removeQuietly(hlsBucket, r.get().objectName());
                }
            } catch (Exception e) {
                log.warn("Không liệt kê được file HLS của video {}: {}", videoId, e.getMessage());
            }
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            task.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                task.run();
            }
        });
    }

    private void removeQuietly(String bucket, String object) {
        try {
            minioClient.removeObject(RemoveObjectArgs.builder().bucket(bucket).object(object).build());
        } catch (Exception e) {
            log.warn("Không xóa được {}/{}: {}", bucket, object, e.getMessage());
        }
    }

    String generateKey() {
        byte[] randomBytes = new byte[8];
        new java.security.SecureRandom().nextBytes(randomBytes);
        return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    public VideoResponseDTO findByVideoId(String videoId) {
        VideoResponseDTO videoResponseDTO = new VideoResponseDTO();
        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found: " + videoId));

        // video bị khóa hoặc đã bị chủ xóa thì người xem coi như không tồn tại
        if (VideoStatus.BLOCKED.name().equals(video.getStatus())
                || VideoStatus.DELETED.name().equals(video.getStatus())) {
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
        boolean failed = VideoStatus.FAILED.name().equals(result.getStatus());
        String failReason = failed ? result.getErrorMessage() : null;
        int updated = videoRepository.updateTranscodeResult(videoId, result.getStatus(),
                completed ? result.getObjectKey() : null,
                completed ? result.getDurationSeconds() : null,
                failReason,
                LocalDateTime.now());
        if (updated == 0) {
            // chủ đã xóa video lúc đang transcode: bỏ qua kết quả, xóa file HLS worker vừa tải lên
            Video deleted = videoRepository.findById(videoId)
                    .filter(v -> VideoStatus.DELETED.name().equals(v.getStatus()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found: " + videoId));
            log.info("Video {} đã bị xóa, bỏ qua kết quả transcode {}", videoId, result.getStatus());
            deleteFilesAfterCommit(deleted.getId(), deleted.getObjectKey());
            return;
        }
        if (completed) {
            eventPublisher.publishEvent(new VideoCompletedEvent(videoId));
        }
        log.info("Đã cập nhật trạng thái video {} thành {}", videoId, result.getStatus());
    }
    private String saveThumbnail(String videoId, MultipartFile file) {
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_IMAGE_TYPES.contains(contentType.toLowerCase())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only JPG, PNG or WEBP images are supported.");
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