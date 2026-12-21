package com.example.videoservice.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * Cache gợi ý trong Redis (RedisCache trong thiết kế), hết hạn sau 10 phút.
 * rec:user:{userId} lưu {"version":n,"items":[...]}.
 * rec:ver:{userId} tăng mỗi khi user thích hoặc xem thêm, để bỏ kết quả tính từ dữ liệu cũ.
 * Redis lỗi thì coi như không có cache.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class RecommendationCache {

    static final Duration TTL = Duration.ofMinutes(10);
    /** Không đọc được phiên bản (Redis lỗi): không dùng và không ghi cache. */
    static final long NO_VERSION = -1;

    private final StringRedisTemplate redis;
    private final ObjectMapper objectMapper;

    private record Entry(long version, List<RecommendationClient.RecItem> items) {
    }

    static String key(Long userId) {
        return "rec:user:" + userId;
    }

    static String versionKey(Long userId) {
        return "rec:ver:" + userId;
    }

    /** Phải đọc phiên bản trước khi tính gợi ý rồi truyền vào get/put. */
    public long version(Long userId) {
        try {
            String v = redis.opsForValue().get(versionKey(userId));
            return v == null ? 0 : Long.parseLong(v);
        } catch (Exception e) {
            log.warn("Đọc phiên bản cache gợi ý lỗi: {}", e.getMessage());
            return NO_VERSION;
        }
    }

    /** Khác phiên bản hoặc định dạng cũ thì coi như chưa có cache. */
    public Optional<List<RecommendationClient.RecItem>> get(Long userId, long version) {
        if (version == NO_VERSION) {
            return Optional.empty();
        }
        try {
            String json = redis.opsForValue().get(key(userId));
            if (json == null) {
                return Optional.empty();
            }
            Entry entry = objectMapper.readValue(json, Entry.class);
            return entry.version() == version ? Optional.of(entry.items()) : Optional.empty();
        } catch (Exception e) {
            log.warn("Đọc cache gợi ý lỗi: {}", e.getMessage());
            return Optional.empty();
        }
    }

    public void put(Long userId, long version, List<RecommendationClient.RecItem> items) {
        if (version == NO_VERSION) {
            return;
        }
        try {
            redis.opsForValue().set(key(userId), objectMapper.writeValueAsString(new Entry(version, items)), TTL);
        } catch (Exception e) {
            log.warn("Ghi cache gợi ý lỗi: {}", e.getMessage());
        }
    }

    /**
     * Xóa cache gợi ý của user. Nếu đang trong transaction thì đợi commit mới xóa,
     * không thì request khác có thể đọc dữ liệu cũ và lưu lại thêm 10 phút.
     */
    public void evict(Long userId) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            delete(userId);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                delete(userId);
            }
        });
    }

    private void delete(Long userId) {
        try {
            redis.opsForValue().increment(versionKey(userId));
            redis.delete(key(userId));
        } catch (Exception e) {
            log.warn("Xóa cache gợi ý lỗi: {}", e.getMessage());
        }
    }
}
