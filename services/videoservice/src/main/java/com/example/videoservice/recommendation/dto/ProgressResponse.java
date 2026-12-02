package com.example.videoservice.recommendation.dto;

/** Bản ghi WatchHistory sau khi ghi tiến độ. */
public record ProgressResponse(int watchDurationSeconds, Integer durationSeconds, boolean completed) {
}
