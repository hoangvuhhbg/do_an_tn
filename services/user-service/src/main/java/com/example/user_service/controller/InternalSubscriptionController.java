package com.example.user_service.controller;

import com.example.user_service.service.SubscriptionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API cho videoservice gọi thẳng cổng 8081, không cần JWT.
 * Gateway chặn /api/v1/internal/** nên bên ngoài không gọi được.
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
