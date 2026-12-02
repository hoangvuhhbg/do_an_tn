package com.example.videoservice.playlist.dto;

/** Trạng thái video trong một playlist (kết quả thêm/bỏ video). */
public record PlaylistVideoStateDTO(Long playlistId, String videoId, boolean contains, long videoCount) {
}
