package com.example.videoservice.event;

/** Phát khi video transcode xong, để tạo embedding và gửi thông báo. */
public record VideoCompletedEvent(String videoId) {
}
