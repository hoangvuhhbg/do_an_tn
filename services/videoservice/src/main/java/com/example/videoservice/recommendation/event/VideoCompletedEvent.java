package com.example.videoservice.recommendation.event;

/** Phát ra khi một video chuyển sang COMPLETED (transcode xong). Module gợi ý nghe để tạo embedding. */
public record VideoCompletedEvent(String videoId) {
}
