package com.example.videoservice.notification.dto;

import java.time.LocalDateTime;

/** Một dòng trong danh sách thông báo (chuông trên thanh trên cùng). */
public record NotificationDTO(Long id, String type, String videoId, String videoTitle, String thumbnailUrl,
                              String channelName, LocalDateTime createdAt, boolean read) {
}
