package com.example.videoservice.recommendation.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.recommendation.dto.ProgressResponse;
import com.example.videoservice.recommendation.entity.WatchHistory;
import com.example.videoservice.recommendation.repository.WatchHistoryRepository;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * Ghi tiến độ xem (quyết định D6) — dùng chung cho module xem video và gợi ý.
 * Trình phát gửi nhiều lần trong một lượt xem: nếu lượt xem gần nhất của (user, video) mới trong vòng 30 phút
 * thì cập nhật bản ghi đó (lấy số giây lớn hơn), ngược lại tạo bản ghi mới (một lượt xem mới).
 */
@Service
@RequiredArgsConstructor
public class WatchHistoryService {

    static final Duration SESSION_WINDOW = Duration.ofMinutes(30);
    static final double COMPLETED_RATIO = 0.9;

    private final WatchHistoryRepository watchHistoryRepository;
    private final VideoRepository videoRepository;
    private final UserRepository userRepository;
    private final RecommendationCache cache;

    @Transactional
    public ProgressResponse recordProgress(Long userId, String videoId, double watchedSeconds) {
        Video video = LikeService.requireCompleted(videoRepository, videoId);
        Integer duration = video.getDurationSeconds();
        int watched = (int) Math.round(watchedSeconds);
        if (duration != null && duration > 0) {
            watched = Math.min(watched, duration);
        }
        LocalDateTime now = LocalDateTime.now();

        WatchHistory wh = watchHistoryRepository.findFirstByUser_IdAndVideo_IdOrderByWatchedAtDesc(userId, videoId)
                .filter(last -> last.getWatchedAt().isAfter(now.minus(SESSION_WINDOW)))
                .orElse(null);
        if (wh == null) {
            wh = new WatchHistory();
            wh.setUser(userRepository.getReferenceById(userId));
            wh.setVideo(video);
            wh.setWatchDurationSeconds(watched);
        } else {
            wh.setWatchDurationSeconds(Math.max(wh.getWatchDurationSeconds(), watched));
        }
        wh.setWatchedAt(now);
        wh.setCompleted(duration != null && duration > 0
                && wh.getWatchDurationSeconds() >= COMPLETED_RATIO * duration);
        watchHistoryRepository.save(wh);

        cache.evict(userId);
        return new ProgressResponse(wh.getWatchDurationSeconds(), duration, wh.isCompleted());
    }
}
