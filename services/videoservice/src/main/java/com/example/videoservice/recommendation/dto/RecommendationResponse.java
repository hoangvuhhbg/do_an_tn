package com.example.videoservice.recommendation.dto;

import java.util.List;

/**
 * Kết quả trả cho frontend.
 * source = "personal" (gợi ý cá nhân / liên quan theo nội dung) hoặc "popular" (fallback video phổ biến).
 */
public record RecommendationResponse(String source, List<VideoCardDTO> videos) {
    public static final String PERSONAL = "personal";
    public static final String RELATED = "related";
    public static final String POPULAR = "popular";
}
