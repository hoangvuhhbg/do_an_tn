package com.example.videoservice.playlist.dto;

/** Một dòng của hộp "Lưu vào Playlist": playlist của tôi và cờ đã chứa video này chưa. */
public record PlaylistContainsDTO(Long id, String name, boolean contains) {
}
