package com.example.videoservice.recommendation.dto;

/** Trạng thái thích của user hiện tại và tổng lượt thích của video. */
public record LikeStatusDTO(boolean liked, long likeCount) {
}
