package com.example.videoservice.repository;

import com.example.videoservice.entity.Video;
import com.example.videoservice.service.SubscriberVisibility;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

/**
 * Các truy vấn lấy thẻ video (getVideosByIds, getPopularVideos trong thiết kế) và video theo kênh.
 * Chỉ lấy video COMPLETED.
 */
public interface RecommendationVideoRepository extends Repository<Video, String> {

    /**
     * Điểm phổ biến = lượt xem + lượt thích tính từ :since, bằng điểm thì video mới hơn đứng trước.
     * :excludeId là video đang xem, để '' nếu không loại.
     */
    @Query(value = """
            SELECT v.id FROM video v
            LEFT JOIN (SELECT video_id, count(*) AS c FROM watch_history
                       WHERE watched_at >= :since GROUP BY video_id) w ON w.video_id = v.id
            LEFT JOIN (SELECT video_id, count(*) AS c FROM likes
                       WHERE created_at >= :since GROUP BY video_id) l ON l.video_id = v.id
            WHERE v.status = 'COMPLETED' AND v.id <> :excludeId
            ORDER BY coalesce(w.c, 0) + coalesce(l.c, 0) DESC, v.created_at DESC, v.id
            LIMIT :limit
            """, nativeQuery = true)
    List<String> findPopularIds(@Param("since") LocalDateTime since,
                                @Param("excludeId") String excludeId,
                                @Param("limit") int limit);

    /** Giống findPopularIds nhưng chỉ lấy video thuộc :genre. */
    @Query(value = """
            SELECT v.id FROM video v
            LEFT JOIN (SELECT video_id, count(*) AS c FROM watch_history
                       WHERE watched_at >= :since GROUP BY video_id) w ON w.video_id = v.id
            LEFT JOIN (SELECT video_id, count(*) AS c FROM likes
                       WHERE created_at >= :since GROUP BY video_id) l ON l.video_id = v.id
            WHERE v.status = 'COMPLETED' AND CAST(:genre AS text) = ANY (string_to_array(v.genre, ', '))
            ORDER BY coalesce(w.c, 0) + coalesce(l.c, 0) DESC, v.created_at DESC, v.id
            LIMIT :limit
            """, nativeQuery = true)
    List<String> findPopularIdsByGenre(@Param("since") LocalDateTime since,
                                       @Param("genre") String genre,
                                       @Param("limit") int limit);

    /**
     * Video mới nhất của các kênh đã đăng ký.
     * Điều kiện hiển thị dùng chung SubscriberVisibility.SQL với phần thông báo.
     */
    @Query(value = "SELECT v.id FROM video v WHERE v.uploader_id IN (:uploaderIds) AND "
            + SubscriberVisibility.SQL
            + " ORDER BY v.created_at DESC, v.id LIMIT :limit", nativeQuery = true)
    List<String> findLatestIdsByUploaders(@Param("uploaderIds") Collection<Long> uploaderIds,
                                          @Param("limit") int limit);

    /** Video của một kênh, mới nhất trước, offset để phân trang. */
    @Query(value = "SELECT v.id FROM video v WHERE v.uploader_id = :uploaderId AND "
            + SubscriberVisibility.SQL
            + " ORDER BY v.created_at DESC, v.id LIMIT :limit OFFSET :offset", nativeQuery = true)
    List<String> findIdsByUploader(@Param("uploaderId") Long uploaderId,
                                   @Param("limit") int limit,
                                   @Param("offset") long offset);

    /**
     * Dữ liệu thẻ video: id, title, thumbnail_url, tên kênh, lượt xem, duration_seconds, created_at,
     * genre, mô tả (tối đa 300 ký tự), id kênh (null nếu người đăng là ADMIN).
     * Thứ tự trả về không theo :ids, service tự sắp lại.
     */
    @Query(value = """
            SELECT v.id, v.title, v.thumbnail_url, coalesce(nullif(u.display_name, ''), u.username),
                   (SELECT count(*) FROM watch_history w WHERE w.video_id = v.id) AS view_count,
                   v.duration_seconds, v.created_at, v.genre, left(v.description, 300),
                   CASE WHEN u.role = 'ADMIN' THEN NULL ELSE u.id END
            FROM video v LEFT JOIN users u ON u.id = v.uploader_id
            WHERE v.id IN (:ids) AND v.status = 'COMPLETED'
            """, nativeQuery = true)
    List<Object[]> findCardRows(@Param("ids") Collection<String> ids);
}
