package com.example.videoservice.service;

import com.example.videoservice.repository.RecommendationVideoRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class RecommendationCacheTest {

    private static final List<RecommendationClient.RecItem> ITEMS =
            List.of(new RecommendationClient.RecItem("abc", "Star Wars", 0.7));

    /** Redis giả trong bộ nhớ: đủ get/set/increment/delete. */
    private final Map<String, String> store = new HashMap<>();
    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    private final RecommendationCache cache = new RecommendationCache(redis, new ObjectMapper());

    @BeforeEach
    @SuppressWarnings("unchecked")
    void fakeRedis() {
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        when(ops.get(any())).thenAnswer(i -> store.get(i.<String>getArgument(0)));
        doAnswer(i -> store.put(i.getArgument(0), i.getArgument(1)))
                .when(ops).set(anyString(), anyString(), any(Duration.class));
        when(ops.increment(anyString())).thenAnswer(i -> Long.parseLong(
                store.merge(i.getArgument(0), "1", (old, one) -> String.valueOf(Long.parseLong(old) + 1))));
        when(redis.delete(anyString())).thenAnswer(i -> store.remove(i.<String>getArgument(0)) != null);
    }

    @AfterEach
    void clearTransaction() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void cungPhienBanThiDocLaiDuoc() {
        cache.put(7L, cache.version(7L), ITEMS);

        assertEquals(Optional.of(ITEMS), cache.get(7L, cache.version(7L)));
    }

    @Test
    void trongTransactionThiChiXoaSauCommit() {
        cache.put(7L, 0, ITEMS);
        TransactionSynchronizationManager.initSynchronization();

        cache.evict(7L);
        assertEquals(Optional.of(ITEMS), cache.get(7L, cache.version(7L)));

        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
        assertEquals(Optional.empty(), cache.get(7L, cache.version(7L)));
    }

    /** User thích video trong lúc FastAPI đang tính: kết quả cũ không được dùng cho lần sau. */
    @Test
    void ketQuaTinhTruocKhiTuongTacKhongDuocDungLai() {
        RecommendationClient client = mock(RecommendationClient.class);
        when(client.getRecommendations(eq(7L), anyInt())).thenAnswer(i -> {
            cache.evict(7L);
            return ITEMS;
        }).thenReturn(ITEMS);
        RecommendationService service =
                new RecommendationService(client, cache, mock(RecommendationVideoRepository.class));

        service.forUser(Optional.of(7L), 10);
        service.forUser(Optional.of(7L), 10);
        service.forUser(Optional.of(7L), 10);

        // lần 2 phải tính lại, lần 3 dùng cache của lần 2
        verify(client, times(2)).getRecommendations(eq(7L), anyInt());
    }
}
