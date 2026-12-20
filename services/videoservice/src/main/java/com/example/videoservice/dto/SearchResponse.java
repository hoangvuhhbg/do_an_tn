package com.example.videoservice.dto;

import com.example.videoservice.dto.VideoCardDTO;

import java.util.List;

/**
 * source = "semantic": khớp tiêu đề rồi tới theo nghĩa.
 * source = "title": Recommendation Service lỗi nên chỉ khớp tiêu đề.
 */
public record SearchResponse(String source, List<VideoCardDTO> videos) {
    public static final String SEMANTIC = "semantic";
    public static final String TITLE = "title";
}
