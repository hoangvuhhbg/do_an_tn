package com.example.videoservice.playlist.dto;

import java.time.LocalDateTime;

/** Một playlist trong danh sách: tên, số video, thumbnail của video đầu tiên. */
public record PlaylistSummaryDTO(Long id, String name, LocalDateTime createdAt, long videoCount, String thumbnailUrl) {
}
