package com.example.videoservice.search.dto;

import com.example.videoservice.recommendation.dto.VideoCardDTO;

import java.util.List;

/**
 * Kết quả tìm kiếm (quyết định G2).
 * source = "semantic": tìm đầy đủ (khớp tiêu đề trước, rồi theo nghĩa); danh sách rỗng nghĩa là không có kết quả.
 * source = "title": Recommendation Service lỗi nên chỉ có phần khớp tiêu đề.
 */
public record SearchResponse(String source, List<VideoCardDTO> videos) {
    public static final String SEMANTIC = "semantic";
    public static final String TITLE = "title";
}
