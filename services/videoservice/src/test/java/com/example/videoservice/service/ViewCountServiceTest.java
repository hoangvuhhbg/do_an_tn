package com.example.videoservice.service;

import com.example.videoservice.repository.VideoRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Đồng bộ lượt xem từ Redis sang DB. */
@ExtendWith(MockitoExtension.class)
class ViewCountServiceTest {

    private static final String KEY = ViewCountService.PENDING_VIEWS_KEY;

    @Mock StringRedisTemplate redisTemplate;
    @Mock HashOperations<String, Object, Object> hashOps;
    @Mock VideoRepository videoRepository;
    @InjectMocks ViewCountService service;

    @BeforeEach
    void setUp() {
        when(redisTemplate.opsForHash()).thenReturn(hashOps);
        when(hashOps.entries(KEY)).thenReturn(Map.of("abc", "3"));
        TransactionSynchronizationManager.initSynchronization();
    }

    @AfterEach
    void clear() {
        TransactionSynchronizationManager.clearSynchronization();
    }

    @Test
    void chiTruRedisSauKhiCommit() {
        when(hashOps.increment(KEY, "abc", -3L)).thenReturn(0L);

        assertEquals(1, service.updateView());

        verify(videoRepository).incrementViewCount("abc", 3L);
        verify(hashOps, never()).increment(any(), any(), anyLong());   // chưa commit

        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);

        verify(hashOps).increment(KEY, "abc", -3L);
        verify(hashOps).delete(KEY, "abc");
    }

    @Test
    void luotXemMoiTrongLucDongBoDuocGiuLai() {
        when(hashOps.increment(KEY, "abc", -3L)).thenReturn(2L);

        service.updateView();
        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);

        verify(hashOps, never()).delete(KEY, "abc");
    }
}
