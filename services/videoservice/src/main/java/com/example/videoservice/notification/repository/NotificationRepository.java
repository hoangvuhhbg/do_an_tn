package com.example.videoservice.notification.repository;

import com.example.videoservice.notification.entity.Notification;
import com.example.videoservice.subscription.service.SubscriberVisibility;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Đọc / đánh dấu đã đọc thông báo. Việc chèn nằm ở NotificationService (JdbcTemplate + ON CONFLICT DO NOTHING).
 * Chỉ hiện thông báo của video còn xem được: VIDEO_READY cần video COMPLETED,
 * NEW_VIDEO cần thỏa SubscriberVisibility (video bị khóa sau đó thì thông báo tự ẩn).
 */
public interface NotificationRepository extends Repository<Notification, Long> {

    String VISIBLE = "((n.type = 'VIDEO_READY' AND v.status = 'COMPLETED') OR (n.type = 'NEW_VIDEO' AND "
            + SubscriberVisibility.SQL + "))";

    /** [id, type, video_id, title, thumbnail_url, tên kênh, created_at, đã đọc], mới nhất trước. */
    @Query(value = "SELECT n.id, n.type, v.id AS video_id, v.title, v.thumbnail_url, "
            + "coalesce(nullif(u.display_name, ''), u.username), n.created_at, n.read_at IS NOT NULL "
            + "FROM notifications n JOIN video v ON v.id = n.video_id LEFT JOIN users u ON u.id = v.uploader_id "
            + "WHERE n.recipient_id = :userId AND " + VISIBLE
            + " ORDER BY n.created_at DESC, n.id DESC LIMIT :limit OFFSET :offset", nativeQuery = true)
    List<Object[]> findRows(@Param("userId") Long userId, @Param("limit") int limit, @Param("offset") int offset);

    @Query(value = "SELECT count(*) FROM notifications n JOIN video v ON v.id = n.video_id "
            + "WHERE n.recipient_id = :userId AND n.read_at IS NULL AND " + VISIBLE, nativeQuery = true)
    long countUnread(@Param("userId") Long userId);

    @Modifying
    @Query(value = "UPDATE notifications SET read_at = :now "
            + "WHERE id = :id AND recipient_id = :userId AND read_at IS NULL", nativeQuery = true)
    int markRead(@Param("userId") Long userId, @Param("id") Long id, @Param("now") LocalDateTime now);

    @Modifying
    @Query(value = "UPDATE notifications SET read_at = :now WHERE recipient_id = :userId AND read_at IS NULL",
            nativeQuery = true)
    int markAllRead(@Param("userId") Long userId, @Param("now") LocalDateTime now);
}
