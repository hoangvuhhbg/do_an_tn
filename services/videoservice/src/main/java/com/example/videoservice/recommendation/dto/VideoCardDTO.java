package com.example.videoservice.recommendation.dto;

import java.time.LocalDateTime;

/**
 * Một video trong danh sách (trang chủ, video liên quan, playlist…): đủ dữ liệu để vẽ thẻ video ở frontend.
 * channelName = display_name của người đăng (không có thì username). genre: "Action, Sci-Fi".
 */
public record VideoCardDTO(
        String id,
        String title,
        String thumbnailUrl,
        String channelName,
        long viewCount,
        Integer durationSeconds,
        LocalDateTime createdAt,
        String genre) {
}
