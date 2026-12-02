package com.example.videoservice.recommendation.repository;

import com.example.videoservice.recommendation.entity.WatchHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/** WatchHistoryDAO trong thiết kế. */
public interface WatchHistoryRepository extends JpaRepository<WatchHistory, Long> {
    /** Lượt xem gần nhất của user với video (để gộp nhiều lần gửi tiến độ trong một lượt xem). */
    Optional<WatchHistory> findFirstByUser_IdAndVideo_IdOrderByWatchedAtDesc(Long userId, String videoId);
}
