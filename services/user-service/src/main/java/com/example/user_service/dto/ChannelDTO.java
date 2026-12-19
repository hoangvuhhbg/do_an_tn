package com.example.user_service.dto;

/** name là displayName, trống thì dùng username. Khách thì subscribed luôn false. */
public record ChannelDTO(Long id, String name, long subscriberCount, boolean subscribed) {
}
