package com.example.videoservice.entity;

import com.example.videoservice.entity.Video;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Thông báo gửi tới một người dùng (bảng này không có trong ERD).
 * recipientId chỉ lưu id, không khóa ngoại, vì bảng users thuộc user-service.
 * Unique (recipient_id, video_id, type) để không báo trùng.
 * Việc chèn làm bằng JdbcTemplate ở NotificationService, entity này chủ yếu để Hibernate tạo bảng.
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
