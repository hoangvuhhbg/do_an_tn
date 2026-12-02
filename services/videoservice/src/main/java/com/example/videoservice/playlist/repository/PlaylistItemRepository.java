package com.example.videoservice.playlist.repository;

import com.example.videoservice.playlist.entity.PlaylistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** PlaylistItemDAO trong thiết kế. */
public interface PlaylistItemRepository extends JpaRepository<PlaylistItem, Long> {

    boolean existsByPlaylist_IdAndVideo_Id(Long playlistId, String videoId);

    /** Id video của playlist theo thứ tự thêm vào (video BLOCKED/chưa xem được bị loại ở bước lấy thẻ). */
    @Query("SELECT i.video.id FROM PlaylistItem i WHERE i.playlist.id = :playlistId ORDER BY i.addedAt, i.id")
    List<String> findVideoIds(@Param("playlistId") Long playlistId);

    /** Id các playlist (trong số :playlistIds) đã chứa video. */
    @Query("SELECT i.playlist.id FROM PlaylistItem i WHERE i.video.id = :videoId AND i.playlist.id IN :playlistIds")
    List<Long> findPlaylistIdsContaining(@Param("videoId") String videoId, @Param("playlistIds") List<Long> playlistIds);

    @Modifying
    @Query("DELETE FROM PlaylistItem i WHERE i.playlist.id = :playlistId AND i.video.id = :videoId")
    int deleteByPlaylistAndVideo(@Param("playlistId") Long playlistId, @Param("videoId") String videoId);

    @Modifying
    @Query("DELETE FROM PlaylistItem i WHERE i.playlist.id = :playlistId")
    int deleteByPlaylist(@Param("playlistId") Long playlistId);
}
