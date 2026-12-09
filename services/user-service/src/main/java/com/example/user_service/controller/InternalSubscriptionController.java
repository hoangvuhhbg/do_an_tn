package com.example.user_service.controller;

import com.example.user_service.service.SubscriptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API nội bộ (quyết định F3): chỉ videoservice gọi thẳng cổng 8081, không có JWT.
 * Gateway chặn mọi /api/v1/internal/** (403) nên client bên ngoài không gọi được qua cổng 8080.
 */
@RestController
@RequestMapping("/api/v1/internal")
@RequiredArgsConstructor
public class InternalSubscriptionController {

    private final SubscriptionService subscriptionService;

    /** Id các kênh mà user đã đăng ký (mục "Từ các kênh bạn đăng ký"). */
    @GetMapping("/users/{userId}/subscriptions")
    public List<Long> channelIds(@PathVariable Long userId) {
        return subscriptionService.getChannelIds(userId);
    }

    /** Id những người đã đăng ký kênh (gửi thông báo NEW_VIDEO). */
    @GetMapping("/channels/{channelId}/subscribers")
    public List<Long> subscriberIds(@PathVariable Long channelId) {
        return subscriptionService.getSubscriberIds(channelId);
    }
}
