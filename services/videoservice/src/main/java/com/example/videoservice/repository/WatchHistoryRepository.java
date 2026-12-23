package com.example.videoservice.repository;

import com.example.videoservice.entity.WatchHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/** WatchHistoryDAO trong thiết kế. */
public interface WatchHistoryRepository extends JpaRepository<WatchHistory, Long> {
    /** Lượt xem gần nhất của user với video (để gộp nhiều lần gửi tiến độ trong một lượt xem). */
    Optional<WatchHistory> findFirstByUser_IdAndVideo_IdOrderByWatchedAtDesc(Long userId, String videoId);

    /**
     * Trang "Lịch sử xem": mỗi video một dòng, gồm lần xem gần nhất, tổng giây đã xem, đã xem hết chưa.
     * Mới nhất trước, chỉ video COMPLETED. Trả: video_id, last_watched_at, total_seconds, completed.
     */
    @Query(value = """
            SELECT w.video_id, max(w.watched_at) AS last_at, sum(w.watch_duration_seconds) AS total, bool_or(w.completed),
                   (SELECT w2.last_position_seconds FROM watch_history w2
                    WHERE w2.user_id = :userId AND w2.video_id = w.video_id
                    ORDER BY w2.watched_at DESC, w2.id DESC LIMIT 1) AS last_pos
            FROM watch_history w JOIN video v ON v.id = w.video_id AND v.status = 'COMPLETED'
            WHERE w.user_id = :userId
            GROUP BY w.video_id
            ORDER BY last_at DESC, w.video_id
            LIMIT :limit OFFSET :offset
            """, nativeQuery = true)
    List<Object[]> findHistoryRows(@Param("userId") Long userId, @Param("limit") int limit, @Param("offset") long offset);

    /** Xóa video khỏi lịch sử xem của user (mọi lượt xem của video đó). */
    @Modifying
    @Query("DELETE FROM WatchHistory w WHERE w.user.id = :userId AND w.video.id = :videoId")
    int deleteByUserAndVideo(@Param("userId") Long userId, @Param("videoId") String videoId);
}
