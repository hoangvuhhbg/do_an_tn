package com.example.videoservice.service;

import com.example.videoservice.dto.ProgressResponse;
import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.entity.WatchHistory;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import com.example.videoservice.repository.WatchHistoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Ghi tiến độ xem: cộng dồn trong 30 phút, giới hạn bằng thời lượng. */
@ExtendWith(MockitoExtension.class)
class WatchHistoryServiceTest {

    @Mock WatchHistoryRepository watchHistoryRepository;
    @Mock VideoRepository videoRepository;
    @Mock UserRepository userRepository;
    @Mock RecommendationCache cache;
    @Mock InteractionLock interactionLock;
    @InjectMocks WatchHistoryService service;

    @BeforeEach
    void setUp() {
        Video v = new Video();
        v.setId("abc");
        v.setStatus(VideoStatus.COMPLETED.name());
        v.setDurationSeconds(120);
        when(videoRepository.findById("abc")).thenReturn(Optional.of(v));
    }

    private void lastWatch(int seconds, int minutesAgo) {
        WatchHistory wh = new WatchHistory();
        wh.setWatchDurationSeconds(seconds);
        wh.setWatchedAt(LocalDateTime.now().minusMinutes(minutesAgo));
        when(watchHistoryRepository.findFirstByUser_IdAndVideo_IdOrderByWatchedAtDesc(7L, "abc"))
                .thenReturn(Optional.of(wh));
    }

    @Test
    void xemTiepTrong30Phut_congDon_vaDanhDauXemHet() {
        lastWatch(60, 5);

        ProgressResponse r = service.recordProgress(7L, "abc", 60, 120.0);

        assertEquals(120, r.watchDurationSeconds());
        assertTrue(r.completed());
        verify(cache).evict(7L);
    }

    @Test
    void tongKhongVuotThoiLuong() {
        lastWatch(100, 5);

        assertEquals(120, service.recordProgress(7L, "abc", 60, null).watchDurationSeconds());
    }

    @Test
    void soGiayQuaLon_khongThanhSoAm() {
        lastWatch(100, 5);

        assertEquals(120, service.recordProgress(7L, "abc", 1e12, 1e15).watchDurationSeconds());
        assertEquals(120, service.recordProgress(7L, "abc", 3e9, null).watchDurationSeconds());
    }

    @Test
    void qua30Phut_taoLuotXemMoi() {
        lastWatch(60, 31);

        ProgressResponse r = service.recordProgress(7L, "abc", 30, null);

        assertEquals(30, r.watchDurationSeconds());
        assertFalse(r.completed());
        verify(watchHistoryRepository).save(argThat(w -> w.getVideo() != null && w.getWatchDurationSeconds() == 30));
    }
}
