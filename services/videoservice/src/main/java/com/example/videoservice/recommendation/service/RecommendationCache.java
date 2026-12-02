package com.example.videoservice.recommendation.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * RedisCache trong thiết kế: lưu tạm danh sách id video gợi ý của từng user (quyết định D7).
 * Key "rec:user:{userId}", giá trị JSON ["id1","id2",...], hết hạn sau 10 phút.
 * Redis lỗi thì coi như không có cache (không làm hỏng request).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class RecommendationCache {

    static final Duration TTL = Duration.ofMinutes(10);
    private static final TypeReference<List<RecommendationClient.RecItem>> LIST_TYPE = new TypeReference<>() {};

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;

    static String key(Long userId) {
        return "rec:user:" + userId;
    }

    /** Định dạng cũ (mảng chuỗi id) không đọc được → coi như chưa có cache. */
    public Optional<List<RecommendationClient.RecItem>> get(Long userId) {
        try {
            String json = redis.opsForValue().get(key(userId));
            return json == null ? Optional.empty() : Optional.of(objectMapper.readValue(json, LIST_TYPE));
        } catch (Exception e) {
            log.warn("Đọc cache gợi ý lỗi: {}", e.getMessage());
            return Optional.empty();
        }
    }

    public void put(Long userId, List<RecommendationClient.RecItem> videoIds) {
        try {
            redis.opsForValue().set(key(userId), objectMapper.writeValueAsString(videoIds), TTL);
        } catch (Exception e) {
            log.warn("Ghi cache gợi ý lỗi: {}", e.getMessage());
        }
    }

    public void evict(Long userId) {
        try {
            redis.delete(key(userId));
        } catch (Exception e) {
            log.warn("Xóa cache gợi ý lỗi: {}", e.getMessage());
        }
    }
}
