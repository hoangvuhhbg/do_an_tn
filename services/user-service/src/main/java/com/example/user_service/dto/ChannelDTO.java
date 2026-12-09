package com.example.user_service.dto;

/**
 * Thông tin một kênh cho giao diện.
 * name = displayName, không có thì username. subscribed: người đang đăng nhập đã đăng ký kênh này chưa
 * (khách luôn false).
 */
public record ChannelDTO(Long id, String name, long subscriberCount, boolean subscribed) {
}
