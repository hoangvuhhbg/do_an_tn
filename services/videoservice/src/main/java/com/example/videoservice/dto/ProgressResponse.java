package com.example.videoservice.dto;

/** Bản ghi WatchHistory sau khi ghi/đọc tiến độ. */
public record ProgressResponse(
        int watchDurationSeconds,
        int positionSeconds,
        Integer durationSeconds,
        boolean completed
) {
}
