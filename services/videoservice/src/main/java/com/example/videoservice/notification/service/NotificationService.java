package com.example.videoservice.notification.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.notification.dto.NotificationDTO;
import com.example.videoservice.notification.entity.NotificationType;
import com.example.videoservice.notification.repository.NotificationRepository;
import com.example.videoservice.recommendation.dto.PageDTO;
import com.example.videoservice.repository.VideoRepository;
import com.example.videoservice.subscription.client.SubscriptionClient;
import com.example.videoservice.subscription.service.SubscriberVisibility;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Tạo và đọc thông báo (quyết định F5). */
@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    static final int MAX_PAGE_SIZE = 50;
    /** Giới hạn page để page * size không tràn int (offset âm gây lỗi 500). */
    static final int MAX_PAGE = 10_000;

    /**
     * ON CONFLICT DO NOTHING: dòng trùng (recipient, video, type) bị PostgreSQL bỏ qua riêng dòng đó,
     * các dòng khác trong lô vẫn được chèn. saveAll() thì một dòng trùng làm hỏng cả lô.
     */
    static final String INSERT_SQL = "INSERT INTO notifications (recipient_id, type, video_id, created_at) "
            + "VALUES (?, ?, ?, ?) ON CONFLICT (recipient_id, video_id, type) DO NOTHING";

    private final VideoRepository videoRepository;
    private final SubscriptionClient subscriptionClient;
    private final NotificationRepository notificationRepository;
    private final JdbcTemplate jdbcTemplate;

    /**
     * Video vừa chuyển COMPLETED: VIDEO_READY cho người đăng (luôn gửi), NEW_VIDEO cho người đăng ký kênh
     * nếu video thỏa SubscriberVisibility. user-service lỗi → danh sách người đăng ký rỗng → chỉ có VIDEO_READY.
     * Gọi lại nhiều lần cho cùng video không tạo bản ghi trùng.
     */
    public void notifyVideoCompleted(String videoId) {
        Video video = videoRepository.findById(videoId).orElse(null);
        if (video == null || video.getUploader() == null) {
            log.warn("Không tạo thông báo cho video {}: không có video hoặc không có người đăng", videoId);
            return;
        }
        Long uploaderId = video.getUploader().getId();
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());

        int ready = insert(List.of(uploaderId), NotificationType.VIDEO_READY, videoId, now);

        int newVideo = 0;
        if (SubscriberVisibility.isVisible(video)) {
            List<Long> subscribers = new ArrayList<>(subscriptionClient.getSubscriberIds(uploaderId));
            subscribers.remove(uploaderId);
            newVideo = insert(subscribers, NotificationType.NEW_VIDEO, videoId, now);
        }
        log.info("Thông báo video {}: VIDEO_READY {} dòng, NEW_VIDEO {} dòng mới", videoId, ready, newVideo);
    }

    /** Chèn hàng loạt, trả về số dòng thực sự được thêm (dòng trùng không tính). */
    private int insert(List<Long> recipients, NotificationType type, String videoId, Timestamp now) {
        if (recipients.isEmpty()) {
            return 0;
        }
        List<Object[]> args = recipients.stream()
                .map(r -> new Object[]{r, type.name(), videoId, now})
                .toList();
        int inserted = 0;
        for (int n : jdbcTemplate.batchUpdate(INSERT_SQL, args)) {
            if (n > 0) inserted += n;
        }
        return inserted;
    }

    @Transactional(readOnly = true)
    public PageDTO<NotificationDTO> list(Long userId, int page, int size) {
        int s = Math.max(1, Math.min(size, MAX_PAGE_SIZE));
        List<Object[]> rows = notificationRepository.findRows(userId, s + 1, Math.max(0, Math.min(page, MAX_PAGE)) * s);
        boolean hasMore = rows.size() > s;
        List<NotificationDTO> items = rows.subList(0, Math.min(rows.size(), s)).stream()
                .map(r -> new NotificationDTO(
                        ((Number) r[0]).longValue(), (String) r[1], (String) r[2], (String) r[3], (String) r[4],
                        (String) r[5], toLocalDateTime(r[6]), Boolean.TRUE.equals(r[7])))
                .toList();
        return new PageDTO<>(items, hasMore);
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return notificationRepository.countUnread(userId);
    }

    @Transactional
    public void markRead(Long userId, Long id) {
        notificationRepository.markRead(userId, id, LocalDateTime.now());
    }

    @Transactional
    public void markAllRead(Long userId) {
        notificationRepository.markAllRead(userId, LocalDateTime.now());
    }

    private static LocalDateTime toLocalDateTime(Object o) {
        if (o instanceof LocalDateTime t) return t;
        if (o instanceof Timestamp t) return t.toLocalDateTime();
        return null;
    }
}
