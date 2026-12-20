package com.example.videoservice.service;

import com.example.videoservice.dto.VideoCardDTO;
import com.example.videoservice.repository.RecommendationVideoRepository;
import com.example.videoservice.service.RecommendationService;
import com.example.videoservice.service.SubscriptionClient;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

/** Video mới của các kênh đã đăng ký. Không cache để video mới hiện ngay. */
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
