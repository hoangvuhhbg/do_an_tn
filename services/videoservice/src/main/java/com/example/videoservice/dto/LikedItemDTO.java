package com.example.videoservice.dto;

import java.time.LocalDateTime;

/** Một video trong "Video đã thích". */
public record LikedItemDTO(VideoCardDTO video, LocalDateTime likedAt) {
}
