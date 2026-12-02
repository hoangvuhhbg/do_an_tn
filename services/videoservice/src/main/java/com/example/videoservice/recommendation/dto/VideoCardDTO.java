package com.example.videoservice.recommendation.dto;

import java.time.LocalDateTime;

/**
 * Một video trong danh sách (trang chủ, video liên quan, playlist…): đủ dữ liệu để vẽ thẻ video ở frontend.
 * channelName = display_name của người đăng (không có thì username). genre: "Action, Sci-Fi".
 * description: tóm tắt (tối đa 300 ký tự) cho banner trang chủ, thêm sau nên client cũ bỏ qua được.
 * reasonTitle, matchScore (D14): chỉ có ở gợi ý cá nhân — "Vì bạn đã xem …" và cosine với vector sở thích; còn lại null.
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
        String description) {

    /** Thẻ không kèm giải thích (phổ biến, liên quan, playlist…). */
    public VideoCardDTO(String id, String title, String thumbnailUrl, String channelName, long viewCount,
                        Integer durationSeconds, LocalDateTime createdAt, String genre) {
        this(id, title, thumbnailUrl, channelName, viewCount, durationSeconds, createdAt, genre, null, null, null);
    }

    public VideoCardDTO withReason(String reasonTitle, Double matchScore) {
        return new VideoCardDTO(id, title, thumbnailUrl, channelName, viewCount, durationSeconds, createdAt, genre,
                reasonTitle, matchScore, description);
    }
}
