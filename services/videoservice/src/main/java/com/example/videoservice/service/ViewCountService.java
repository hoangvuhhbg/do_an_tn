package com.example.videoservice.service;

import com.example.videoservice.repository.VideoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class ViewCountService {

    public static final String PENDING_VIEWS_KEY = "video:views:pending";
    private static final String VIEW_DEDUPE_PREFIX = "video:view:dedupe:";
    private static final Duration VIEW_SESSION_WINDOW = Duration.ofMinutes(30);

    private final StringRedisTemplate redisTemplate;
    private final VideoRepository videoRepository;

    public void increaseView(String videoId) {
        try {
            redisTemplate.opsForHash().increment(PENDING_VIEWS_KEY, videoId, 1L);
        } catch (Exception e) {
            log.warn("Không thể ghi lượt xem tạm vào Redis cho video {}: {}", videoId, e.getMessage());
        }
    }

    public void recordView(String videoId, String viewerKey) {
        LikeService.requireCompleted(videoRepository, videoId);
        String dedupeKey = VIEW_DEDUPE_PREFIX + videoId + ":" + viewerKey;
        try {
            Boolean isFirst = redisTemplate.opsForValue().setIfAbsent(dedupeKey, "1", VIEW_SESSION_WINDOW);
            if (Boolean.TRUE.equals(isFirst)) {
                increaseView(videoId);
            }
        } catch (Exception e) {
            log.warn("Không thể ghi lượt xem vào Redis cho video {}: {}", videoId, e.getMessage());
        }
    }

    public static String shortHash(String input) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest((input == null ? "" : input).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest, 0, 8);
        } catch (Exception e) {
            return Integer.toHexString((input == null ? "" : input).hashCode());
        }
    }

    public Map<String, Long> getPendingViews(Collection<String> videoIds) {
        if (videoIds == null || videoIds.isEmpty()) {
            return Map.of();
        }
        try {
            List<String> keys = new ArrayList<>(videoIds);
            List<Object> rawValues = redisTemplate.opsForHash().multiGet(PENDING_VIEWS_KEY, new ArrayList<>(keys));
            Map<String, Long> result = new HashMap<>();
            for (int i = 0; i < keys.size(); i++) {
                Object val = rawValues.get(i);
                if (val != null) {
                    long parsed = Long.parseLong(val.toString());
                    if (parsed > 0) {
                        result.put(keys.get(i), parsed);
                    }
                }
            }
            return result;
        } catch (Exception e) {
            return Map.of();
        }
    }

    /** Trừ đúng phần đã ghi vào DB, lượt xem mới đến trong lúc đồng bộ vẫn được giữ. */
    private void subtractPending(String videoId, long delta) {
        try {
            Long remaining = redisTemplate.opsForHash().increment(PENDING_VIEWS_KEY, videoId, -delta);
            if (remaining != null && remaining <= 0) {
                redisTemplate.opsForHash().delete(PENDING_VIEWS_KEY, videoId);
            }
        } catch (Exception e) {
            log.warn("Không trừ được lượt xem đã đồng bộ của video {}: {}", videoId, e.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "${app.view-sync.interval-ms:60000}")
    @Transactional
    public int updateView() {
        HashOperations<String, Object, Object> hashOps = redisTemplate.opsForHash();
        Map<Object, Object> entries;
        try {
            entries = hashOps.entries(PENDING_VIEWS_KEY);
        } catch (Exception e) {
            log.warn("Không thể đọc lượt xem từ Redis để đồng bộ: {}", e.getMessage());
            return 0;
        }

        if (entries.isEmpty()) {
            return 0;
        }

        Map<String, Long> synced = new HashMap<>();
        int syncedVideos = 0;
        long totalViews = 0;
        for (Map.Entry<Object, Object> entry : entries.entrySet()) {
            String videoId = String.valueOf(entry.getKey());
            long delta;
            try {
                delta = Long.parseLong(String.valueOf(entry.getValue()));
            } catch (NumberFormatException ignored) {
                hashOps.delete(PENDING_VIEWS_KEY, videoId);
                continue;
            }
            if (delta <= 0) {
                hashOps.delete(PENDING_VIEWS_KEY, videoId);
                continue;
            }

            videoRepository.incrementViewCount(videoId, delta);
            synced.put(videoId, delta);
            syncedVideos++;
            totalViews += delta;
        }

        // Commit xong mới trừ trong Redis: DB lỗi thì lượt xem còn nguyên, phút sau cộng lại
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                synced.forEach((videoId, delta) -> subtractPending(videoId, delta));
            }
        });

        if (syncedVideos > 0) {
            log.info("Đã đồng bộ {} lượt xem cho {} video từ Redis sang DB", totalViews, syncedVideos);
        }
        return syncedVideos;
    }
}
