package com.example.videoservice.subscription.client;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;

/**
 * Gọi API nội bộ của user-service (quyết định F3). Gọi thẳng cổng 8081, không qua gateway (gateway chặn /internal).
 * Timeout 2 giây; user-service lỗi/tắt → danh sách rỗng (như RecommendationClient), không làm hỏng request.
 */
@Component
@Slf4j
public class SubscriptionClient {

    private static final ParameterizedTypeReference<List<Long>> IDS = new ParameterizedTypeReference<>() {};

    private final RestClient restClient;

    public SubscriptionClient(@Value("${services.user.url:http://localhost:8081}") String baseUrl,
                              @Value("${services.user.timeout-ms:2000}") int timeoutMs) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restClient = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    /** Id các kênh mà user đã đăng ký. */
    public List<Long> getChannelIds(Long userId) {
        return getIds("/api/v1/internal/users/{id}/subscriptions", userId);
    }

    /** Id những người đã đăng ký kênh. */
    public List<Long> getSubscriberIds(Long channelId) {
        return getIds("/api/v1/internal/channels/{id}/subscribers", channelId);
    }

    private List<Long> getIds(String uri, Long id) {
        try {
            List<Long> ids = restClient.get().uri(uri, id).retrieve().body(IDS);
            return ids == null ? List.of() : ids;
        } catch (Exception e) {
            log.warn("user-service lỗi ({} {}): {}", uri, id, e.getMessage());
            return List.of();
        }
    }
}
