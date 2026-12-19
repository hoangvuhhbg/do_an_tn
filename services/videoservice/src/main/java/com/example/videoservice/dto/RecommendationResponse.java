package com.example.videoservice.dto;

import java.util.List;

/** source cho biết danh sách là gợi ý (cá nhân, liên quan) hay video phổ biến. */
public record RecommendationResponse(String source, List<VideoCardDTO> videos) {
    public static final String PERSONAL = "personal";
    public static final String RELATED = "related";
    public static final String POPULAR = "popular";
}
