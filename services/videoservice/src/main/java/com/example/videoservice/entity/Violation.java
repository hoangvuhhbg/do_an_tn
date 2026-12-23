package com.example.videoservice.entity;

import com.example.videoservice.entity.User;
import com.example.videoservice.entity.Video;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/** Báo cáo vi phạm. admin còn null khi báo cáo đang chờ. */
@Entity
@Table(name = "violation", indexes = {
        @Index(name = "idx_violation_video_status", columnList = "video_id, status"),
        @Index(name = "idx_violation_status", columnList = "status, created_at")})
@Getter
@Setter
@NoArgsConstructor
public class Violation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ViolationReason reason;

    @Column(length = 1000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ViolationStatus status = ViolationStatus.PENDING;

    @Column(length = 1000)
    private String adminNote;

    /** Admin bác bỏ và kết luận người báo cáo cố tình báo sai (quyết định C9). */
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean abusive = false;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime resolvedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "admin_id")
    private User admin;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "video_id", nullable = false)
    private Video video;
}
