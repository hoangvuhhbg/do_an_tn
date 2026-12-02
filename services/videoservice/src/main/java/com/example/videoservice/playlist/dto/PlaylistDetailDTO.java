package com.example.videoservice.playlist.dto;

import com.example.videoservice.recommendation.dto.VideoCardDTO;

import java.time.LocalDateTime;
import java.util.List;

public record PlaylistDetailDTO(Long id, String name, LocalDateTime createdAt, List<VideoCardDTO> videos) {
}
