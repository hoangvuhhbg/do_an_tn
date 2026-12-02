package com.example.videoservice.playlist.repository;

import com.example.videoservice.playlist.entity.Playlist;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** PlaylistDAO trong thiết kế. */
public interface PlaylistRepository extends JpaRepository<Playlist, Long> {

    /**
     * Danh sách playlist của user: id, name, created_at, số video xem được (COMPLETED),
     * thumbnail của video đầu tiên (được thêm sớm nhất, COMPLETED).
     */
    @Query(value = """
            SELECT p.id, p.name, p.created_at,
                   (SELECT count(*) FROM playlist_item i JOIN video v ON v.id = i.video_id
                    WHERE i.playlist_id = p.id AND v.status = 'COMPLETED') AS video_count,
                   (SELECT v.thumbnail_url FROM playlist_item i JOIN video v ON v.id = i.video_id
                    WHERE i.playlist_id = p.id AND v.status = 'COMPLETED'
                    ORDER BY i.added_at, i.id LIMIT 1) AS thumbnail_url
            FROM playlist p WHERE p.user_id = :userId
            ORDER BY p.created_at DESC, p.id DESC
            """, nativeQuery = true)
    List<Object[]> findSummaries(@Param("userId") Long userId);

    /** Một playlist: cùng cột như findSummaries. */
    @Query(value = """
            SELECT p.id, p.name, p.created_at,
                   (SELECT count(*) FROM playlist_item i JOIN video v ON v.id = i.video_id
                    WHERE i.playlist_id = p.id AND v.status = 'COMPLETED') AS video_count,
                   (SELECT v.thumbnail_url FROM playlist_item i JOIN video v ON v.id = i.video_id
                    WHERE i.playlist_id = p.id AND v.status = 'COMPLETED'
                    ORDER BY i.added_at, i.id LIMIT 1) AS thumbnail_url
            FROM playlist p WHERE p.id = :id
            """, nativeQuery = true)
    List<Object[]> findSummaryById(@Param("id") Long id);
}
