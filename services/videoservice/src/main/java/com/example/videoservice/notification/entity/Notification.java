package com.example.videoservice.notification.entity;

import com.example.videoservice.entity.Video;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Một thông báo gửi tới một người dùng (quyết định F5). Bảng bổ sung, ERD không có.
 * - recipientId: CHỈ lưu id, không khóa ngoại (bảng users thuộc user-service) nên không dùng @ManyToOne.
 * - video: khóa ngoại tới bảng video của chính videoservice.
 * - unique (recipient_id, video_id, type): cùng một video không báo hai lần cho một người;
 *   NotificationService chèn bằng INSERT ... ON CONFLICT DO NOTHING dựa vào ràng buộc này.
 * Bản ghi được chèn bằng JdbcTemplate; entity chỉ để Hibernate tạo bảng (ddl-auto) và mô tả cấu trúc.
 */
@Entity
@Table(name = "notifications",
        uniqueConstraints = @UniqueConstraint(name = "uk_notification_recipient_video_type",
                columnNames = {"recipient_id", "video_id", "type"}),
        indexes = @Index(name = "idx_notification_recipient_created", columnList = "recipient_id, created_at"))
@Getter
@Setter
@NoArgsConstructor
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "recipient_id", nullable = false)
    private Long recipientId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private NotificationType type;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "video_id", nullable = false)
    private Video video;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /** null = chưa đọc. */
    @Column(name = "read_at")
    private LocalDateTime readAt;
}
