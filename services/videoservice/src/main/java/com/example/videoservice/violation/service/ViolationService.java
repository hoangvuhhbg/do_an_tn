package com.example.videoservice.violation.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import com.example.videoservice.violation.dto.AdminVideoDTO;
import com.example.videoservice.violation.dto.ViolationDTO;
import com.example.videoservice.violation.entity.Violation;
import com.example.videoservice.violation.entity.ViolationReason;
import com.example.videoservice.violation.entity.ViolationStatus;
import com.example.videoservice.violation.repository.ViolationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

/** Nghiệp vụ báo cáo vi phạm (quyết định mục C). */
@Service
@RequiredArgsConstructor
@Slf4j
public class ViolationService {

    static final int MAX_TEXT = 1000;

    private final ViolationRepository violationRepository;
    private final VideoRepository videoRepository;
    private final UserRepository userRepository;

    @Value("${minio.endpoint}")
    private String minioEndpoint;

    @Value("${minio.bucket.hls}")
    private String hlsBucket;

    /** Người dùng gửi báo cáo (C1). */
    @Transactional
    public ViolationDTO report(Long userId, String videoId, ViolationReason reason, String description) {
        if (reason == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu hoặc sai lý do báo cáo");
        }
        String desc = description == null ? null : description.trim();
        if (desc != null && desc.length() > MAX_TEXT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mô tả tối đa " + MAX_TEXT + " ký tự");
        }
        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy video " + videoId));
        if (!VideoStatus.COMPLETED.name().equals(video.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Video không ở trạng thái xem được");
        }
        if (violationRepository.existsByUser_IdAndVideo_IdAndStatus(userId, videoId, ViolationStatus.PENDING)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bạn đã báo cáo video này, đang chờ xử lý");
        }
        Violation v = new Violation();
        v.setReason(reason);
        v.setDescription(desc == null || desc.isEmpty() ? null : desc);
        v.setUser(userRepository.getReferenceById(userId));
        v.setVideo(video);
        violationRepository.saveAndFlush(v);
        return toDto(v);
    }

    /** getReportList: status null = tất cả. */
    @Transactional(readOnly = true)
    public List<ViolationDTO> list(String statusParam) {
        ViolationStatus status = null;
        if (statusParam != null && !statusParam.isBlank()) {
            try {
                status = ViolationStatus.valueOf(statusParam.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "status phải là PENDING, RESOLVED hoặc REJECTED");
            }
        }
        return violationRepository.findReports(status).stream().map(this::toDto).toList();
    }

    /** "Xóa video" = xóa mềm (C4): video → BLOCKED, mọi báo cáo PENDING của video → RESOLVED. */
    @Transactional
    public ViolationDTO resolve(Long adminId, Long id, String note) {
        Violation v = requirePending(id);
        Video video = v.getVideo();
        video.setStatus(VideoStatus.BLOCKED.name());
        videoRepository.save(video);
        LocalDateTime now = LocalDateTime.now();
        for (Violation p : violationRepository.findByVideo_IdAndStatus(video.getId(), ViolationStatus.PENDING)) {
            close(p, ViolationStatus.RESOLVED, adminId, note, now);
        }
        log.info("Admin {} khóa video {} (báo cáo {})", adminId, video.getId(), id);
        return toDto(v);
    }

    /** "Không vi phạm" (C5): báo cáo → REJECTED, video giữ nguyên. */
    @Transactional
    public ViolationDTO reject(Long adminId, Long id, String note) {
        Violation v = requirePending(id);
        close(v, ViolationStatus.REJECTED, adminId, note, LocalDateTime.now());
        return toDto(v);
    }

    /** Admin xem video của báo cáo để đối chiếu, kể cả khi đã BLOCKED. */
    @Transactional(readOnly = true)
    public AdminVideoDTO getVideoForAdmin(Long id) {
        Violation v = violationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo " + id));
        Video video = v.getVideo();
        String url = String.format("%s/%s/%s", minioEndpoint, hlsBucket, video.getObjectKey());
        return new AdminVideoDTO(video.getId(), video.getTitle(), video.getDescription(), video.getStatus(),
                video.getUploader() == null ? null : video.getUploader().getUsername(), url);
    }

    private Violation requirePending(Long id) {
        Violation v = violationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo " + id));
        if (v.getStatus() != ViolationStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Báo cáo đã được xử lý");
        }
        return v;
    }

    private void close(Violation v, ViolationStatus status, Long adminId, String note, LocalDateTime now) {
        v.setStatus(status);
        v.setAdmin(userRepository.getReferenceById(adminId));
        v.setResolvedAt(now);
        String n = note == null ? null : note.trim();
        v.setAdminNote(n == null || n.isEmpty() ? null : (n.length() > MAX_TEXT ? n.substring(0, MAX_TEXT) : n));
        violationRepository.save(v);
    }

    private ViolationDTO toDto(Violation v) {
        Video video = v.getVideo();
        return new ViolationDTO(v.getId(),
                new ViolationDTO.VideoInfo(video.getId(), video.getTitle(), video.getStatus(), video.getThumbnailUrl()),
                v.getUser().getUsername(), v.getReason().name(), v.getReason().label(), v.getDescription(),
                v.getStatus().name(), v.getAdminNote(), v.getCreatedAt(), v.getResolvedAt());
    }
}
