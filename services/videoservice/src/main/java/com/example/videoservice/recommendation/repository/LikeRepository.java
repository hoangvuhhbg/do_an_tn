package com.example.videoservice.recommendation.repository;

import com.example.videoservice.recommendation.entity.Like;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/** LikeDAO trong thiết kế. */
public interface LikeRepository extends JpaRepository<Like, Long> {
    Optional<Like> findByUser_IdAndVideo_Id(Long userId, String videoId);

    boolean existsByUser_IdAndVideo_Id(Long userId, String videoId);

    long countByVideo_Id(String videoId);

    /** Trang "Video đã thích" (D15): video_id, created_at; mới nhất trước, chỉ video COMPLETED. */
    @Query(value = """
            SELECT l.video_id, l.created_at
            FROM likes l JOIN video v ON v.id = l.video_id AND v.status = 'COMPLETED'
            WHERE l.user_id = :userId
            ORDER BY l.created_at DESC, l.id DESC
            LIMIT :limit OFFSET :offset
            """, nativeQuery = true)
    List<Object[]> findLikedRows(@Param("userId") Long userId, @Param("limit") int limit, @Param("offset") int offset);
}
