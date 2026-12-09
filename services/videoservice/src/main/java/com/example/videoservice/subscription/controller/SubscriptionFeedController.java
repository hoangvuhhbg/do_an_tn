package com.example.videoservice.subscription.controller;

import com.example.videoservice.recommendation.dto.VideoCardDTO;
import com.example.videoservice.security.CurrentUser;
import com.example.videoservice.subscription.service.SubscriptionFeedService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Trang chủ: "Từ các kênh bạn đăng ký". Nằm dưới /api/v1/me/** nên đã bắt buộc JWT ở cả service lẫn gateway. */
@RestController
@RequestMapping("/api/v1/me")
@RequiredArgsConstructor
public class SubscriptionFeedController {

    static final int MAX_LIMIT = 50;

    private final SubscriptionFeedService feedService;

    @GetMapping("/subscription-videos")
    public List<VideoCardDTO> subscriptionVideos(@RequestParam(defaultValue = "20") int limit) {
        return feedService.latestFromSubscriptions(CurrentUser.requireId(), Math.max(1, Math.min(limit, MAX_LIMIT)));
    }
}
