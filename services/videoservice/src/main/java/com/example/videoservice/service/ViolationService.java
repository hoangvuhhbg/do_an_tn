package com.example.videoservice.service;

import com.example.videoservice.config.ReportRules;
import com.example.videoservice.dto.ReportAlertsDTO;
import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import com.example.videoservice.dto.AdminVideoDTO;
import com.example.videoservice.dto.ViolationDTO;
import com.example.videoservice.entity.Violation;
import com.example.videoservice.entity.ViolationReason;
import com.example.videoservice.entity.ViolationStatus;
import com.example.videoservice.repository.ViolationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Nghiệp vụ báo cáo vi phạm. */
@Service
@RequiredArgsConstructor
@Slf4j
public class ViolationService {

    static final int MAX_TEXT = 1000;
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("MMM d, yyyy, HH:mm", Locale.ENGLISH);

    private final ViolationRepository violationRepository;
    private final VideoRepository videoRepository;
    private final UserRepository userRepository;
    private final InteractionLock interactionLock;
    private final ReportStatsService statsService;
    private final ReportRules rules;

    @Value("${minio.endpoint}")
    private String minioEndpoint;

    @Value("${minio.bucket.hls}")
    private String hlsBucket;

    /** Người dùng gửi báo cáo. Các quy tắc chống báo cáo sai: quyết định C9. */
    @Transactional
    public ViolationDTO report(Long userId, String videoId, ViolationReason reason, String description) {
        if (reason == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Missing or invalid report reason");
        }
        String desc = description == null ? null : description.trim();
        if (desc != null && desc.length() > MAX_TEXT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Description must be at most " + MAX_TEXT + " characters");
        }
        if (reason == ViolationReason.OTHER && (desc == null || desc.isEmpty())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please describe the violation when choosing \"Other\"");
        }
        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found: " + videoId));
        if (!VideoStatus.COMPLETED.name().equals(video.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This video is not available");
        }
        // Khóa theo người dùng (không theo video) để đếm đúng số báo cáo đang chờ khi gửi nhiều request cùng lúc
        interactionLock.lock("report", userId, "");
        LocalDateTime suspendedUntil = statsService.suspendedUntil(userId);
        if (suspendedUntil != null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You cannot report videos until " + suspendedUntil.format(DATE_TIME) + " because of repeated false reports");
        }
        if (violationRepository.existsByUser_IdAndVideo_IdAndStatus(userId, videoId, ViolationStatus.PENDING)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already reported this video; the report is pending");
        }
        // "Other" có thể là nhiều lỗi khác nhau nên không chặn báo cáo lại
        if (reason != ViolationReason.OTHER && violationRepository
                .existsByUser_IdAndVideo_IdAndReasonAndStatus(userId, videoId, reason, ViolationStatus.REJECTED)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Your report for this reason was already reviewed and rejected. You can still report a different violation");
        }
        if (violationRepository.countByUser_IdAndStatus(userId, ViolationStatus.PENDING) >= rules.getMaxPending()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "You have " + rules.getMaxPending() + " reports waiting for review. Please wait until some are handled");
        }
        Violation v = new Violation();
        v.setReason(reason);
        v.setDescription(desc == null || desc.isEmpty() ? null : desc);
        v.setUser(userRepository.getReferenceById(userId));
        v.setVideo(video);
        violationRepository.saveAndFlush(v);
        return toDto(v);
    }

    /** status, reporterId null thì không lọc. */
    @Transactional(readOnly = true)
    public List<ViolationDTO> list(String statusParam, Long reporterId) {
        ViolationStatus status = null;
        if (statusParam != null && !statusParam.isBlank()) {
            try {
                status = ViolationStatus.valueOf(statusParam.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "status must be PENDING, RESOLVED or REJECTED");
            }
        }
        List<Violation> reports = violationRepository.findReports(status, reporterId);
        Map<Long, ReportAlertsDTO> alerts = statsService.alerts(reports);
        return reports.stream().map(v -> toDto(v, alerts.get(v.getId()))).toList();
    }

    /** Khóa video và đóng mọi báo cáo đang chờ của video đó. Không xóa bản ghi để còn lịch sử. */
    @Transactional
    public ViolationDTO resolve(Long adminId, Long id, String note) {
        Violation v = requirePending(id);
        Video video = v.getVideo();
        // video chủ đã xóa thì giữ DELETED, chỉ đóng báo cáo
        if (!VideoStatus.DELETED.name().equals(video.getStatus())) {
            video.setStatus(VideoStatus.BLOCKED.name());
            videoRepository.save(video);
        }
        LocalDateTime now = LocalDateTime.now();
        for (Violation p : violationRepository.findByVideo_IdAndStatus(video.getId(), ViolationStatus.PENDING)) {
            close(p, ViolationStatus.RESOLVED, adminId, note, now);
        }
        log.info("Admin {} xử lý báo cáo {}, video {} → {}", adminId, id, video.getId(), video.getStatus());
        return toDto(v);
    }

    /** Bác bỏ báo cáo, video giữ nguyên. abusive = người báo cáo cố tình báo sai. */
    @Transactional
    public ViolationDTO reject(Long adminId, Long id, String note, boolean abusive) {
        Violation v = requirePending(id);
        v.setAbusive(abusive);
        close(v, ViolationStatus.REJECTED, adminId, note, LocalDateTime.now());
        return toDto(v);
    }

    /** Admin xem video của báo cáo để đối chiếu, kể cả khi đã BLOCKED. */
    @Transactional(readOnly = true)
    public AdminVideoDTO getVideoForAdmin(Long id) {
        Violation v = violationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found: " + id));
        Video video = v.getVideo();
        String url = String.format("%s/%s/%s", minioEndpoint, hlsBucket, video.getObjectKey());
        return new AdminVideoDTO(video.getId(), video.getTitle(), video.getDescription(), video.getStatus(),
                video.getUploader() == null ? null : video.getUploader().getUsername(), url);
    }

    private Violation requirePending(Long id) {
        Violation v = violationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found: " + id));
        if (v.getStatus() != ViolationStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This report has already been handled");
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
        return toDto(v, null);
    }

    private ViolationDTO toDto(Violation v, ReportAlertsDTO alerts) {
        Video video = v.getVideo();
        return new ViolationDTO(v.getId(),
                new ViolationDTO.VideoInfo(video.getId(), video.getTitle(), video.getStatus(), video.getThumbnailUrl()),
                v.getUser().getUsername(), v.getReason().name(), v.getReason().label(), v.getDescription(),
                v.getStatus().name(), v.getAdminNote(), v.isAbusive(), v.getCreatedAt(), v.getResolvedAt(), alerts);
    }
}
