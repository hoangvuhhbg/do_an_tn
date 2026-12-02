package com.example.videoservice.recommendation.dto;

import java.time.LocalDateTime;

/** Một video trong "Video đã thích". */
public record LikedItemDTO(VideoCardDTO video, LocalDateTime likedAt) {
}
