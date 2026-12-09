package com.example.videoservice.subscription.service;

import com.example.videoservice.recommendation.dto.VideoCardDTO;
import com.example.videoservice.recommendation.repository.RecommendationVideoRepository;
import com.example.videoservice.recommendation.service.RecommendationService;
import com.example.videoservice.subscription.client.SubscriptionClient;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Mục "Từ các kênh bạn đăng ký" (quyết định F4): hỏi user-service danh sách kênh → lấy video mới nhất của các kênh đó.
 * Không cache để video mới hiện ngay. user-service lỗi → SubscriptionClient trả rỗng → mục trống (giao diện ẩn đi).
 */
@Service
@RequiredArgsConstructor
public class SubscriptionFeedService {

    private final SubscriptionClient subscriptionClient;
    private final RecommendationVideoRepository videoRepository;
    private final RecommendationService recommendationService;

    public List<VideoCardDTO> latestFromSubscriptions(Long userId, int limit) {
        List<Long> channelIds = subscriptionClient.getChannelIds(userId);
        if (channelIds.isEmpty()) {
            return List.of();
        }
        // Dùng lại getVideosByIds để thẻ video giống hệt các hàng khác trên trang chủ
        return recommendationService.getVideosByIds(videoRepository.findLatestIdsByUploaders(channelIds, limit));
    }
}
