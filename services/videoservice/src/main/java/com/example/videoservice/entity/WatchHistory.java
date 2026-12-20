package com.example.videoservice.entity;

import com.example.videoservice.entity.User;
import com.example.videoservice.entity.Video;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Lịch sử xem (lớp WatchHistory, Chương 3). Mỗi lượt xem là một bản ghi; lượt xem của video = số bản ghi
 * (quyết định D6). Module gợi ý chỉ đọc bảng này.
 */
@Entity
@Table(name = "watch_history", indexes = {
        @Index(name = "idx_watch_history_user", columnList = "user_id"),
        @Index(name = "idx_watch_history_video", columnList = "video_id")
})
@Getter
@Setter
@NoArgsConstructor
public class WatchHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "video_id", nullable = false)
    private Video video;

    @Column(nullable = false)
    private LocalDateTime watchedAt;

    @Column(nullable = false)
    private Integer watchDurationSeconds;

    /** Vị trí phát gần nhất (giây) để tiếp tục xem từ đoạn đang dở. */
    private Integer lastPositionSeconds;

    @Column(nullable = false)
    private boolean completed;
}
