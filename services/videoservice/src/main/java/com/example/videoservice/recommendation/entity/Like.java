package com.example.videoservice.recommendation.entity;

import com.example.videoservice.entity.User;
import com.example.videoservice.entity.Video;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Lượt thích (lớp Like, Chương 3). Bảng tên "likes" vì LIKE là từ khóa SQL.
 * Mỗi user thích một video tối đa một lần (quyết định D5).
 */
@Entity
@Table(name = "likes",
        uniqueConstraints = @UniqueConstraint(name = "uk_likes_user_video", columnNames = {"user_id", "video_id"}),
        indexes = @Index(name = "idx_likes_video", columnList = "video_id"))
@Getter
@Setter
@NoArgsConstructor
public class Like {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "video_id", nullable = false)
    private Video video;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
