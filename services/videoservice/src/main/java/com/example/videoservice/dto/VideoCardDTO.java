package com.example.videoservice.dto;

import java.time.LocalDateTime;

/**
 * Dữ liệu để vẽ một thẻ video.
 * channelName là display_name, trống thì username. channelId null nếu người đăng là ADMIN hoặc không có.
 * description cắt còn 300 ký tự, dùng cho banner.
 * reasonTitle và matchScore chỉ có ở gợi ý cá nhân.
 */
public record VideoCardDTO(
        String id,
        String title,
        String thumbnailUrl,
        String channelName,
        long viewCount,
        Integer durationSeconds,
        LocalDateTime createdAt,
        String genre,
        String reasonTitle,
        Double matchScore,
        String description,
        Long channelId) {

    /** Thẻ không kèm giải thích (phổ biến, liên quan, playlist…). */
    public VideoCardDTO(String id, String title, String thumbnailUrl, String channelName, long viewCount,
                        Integer durationSeconds, LocalDateTime createdAt, String genre) {
        this(id, title, thumbnailUrl, channelName, viewCount, durationSeconds, createdAt, genre, null, null, null, null);
    }

    public VideoCardDTO withReason(String reasonTitle, Double matchScore) {
        return new VideoCardDTO(id, title, thumbnailUrl, channelName, viewCount, durationSeconds, createdAt, genre,
                reasonTitle, matchScore, description, channelId);
    }
}
