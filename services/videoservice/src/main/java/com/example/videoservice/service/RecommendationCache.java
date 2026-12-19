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
 * RedisCache trong thiết kế: lưu tạm danh sách video gợi ý của từng user (quyết định D7).
 * Key "rec:user:{userId}", giá trị JSON {"version":n,"items":[...]}, hết hạn sau 10 phút.
 * Key "rec:ver:{userId}" đếm số lần dữ liệu của user thay đổi: kết quả tính từ phiên bản cũ (request chạy
 * song song với lượt thích/lượt xem) không được dùng. Redis lỗi thì coi như không có cache (không làm hỏng request).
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

    /** Phiên bản dữ liệu hiện tại của user. Phải đọc TRƯỚC khi tính gợi ý rồi truyền vào get/put. */
    public long version(Long userId) {
        try {
            String v = redis.opsForValue().get(versionKey(userId));
            return v == null ? 0 : Long.parseLong(v);
        } catch (Exception e) {
            log.warn("Đọc phiên bản cache gợi ý lỗi: {}", e.getMessage());
            return NO_VERSION;
        }
    }

    /** Khác phiên bản hoặc định dạng cũ → coi như chưa có cache. */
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
     * Xóa cache gợi ý của user. Đang trong transaction thì đợi commit xong mới xóa: xóa trước commit, một request
     * gợi ý chen vào giữa sẽ đọc dữ liệu cũ rồi lưu lại thêm 10 phút. Rollback thì dữ liệu không đổi, không cần xóa.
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
