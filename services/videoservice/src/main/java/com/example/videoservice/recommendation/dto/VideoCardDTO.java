package com.example.videoservice.recommendation.dto;

import java.time.LocalDateTime;

/** Một video trong danh sách (trang chủ, video liên quan): đủ dữ liệu để vẽ thẻ video ở frontend. */
public record VideoCardDTO(
        String id,
        String title,
        String thumbnailUrl,
        String channelName,
        long viewCount,
        Integer durationSeconds,
        LocalDateTime createdAt) {
}
