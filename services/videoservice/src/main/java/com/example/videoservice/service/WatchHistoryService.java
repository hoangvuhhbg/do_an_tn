package com.example.videoservice.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.dto.ProgressResponse;
import com.example.videoservice.entity.WatchHistory;
import com.example.videoservice.repository.WatchHistoryRepository;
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
    public ProgressResponse recordProgress(Long userId, String videoId, double watchedSeconds, Double positionSeconds) {
        Video video = LikeService.requireCompleted(videoRepository, videoId);
        Integer duration = video.getDurationSeconds();
        int watched = (int) Math.round(watchedSeconds);
        if (duration != null && duration > 0) {
            watched = Math.min(watched, duration);
        }
        int position = positionSeconds != null ? (int) Math.floor(positionSeconds) : 0;
        if (duration != null && duration > 0) {
            position = Math.min(Math.max(position, 0), duration);
        } else {
            position = Math.max(position, 0);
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
        if (positionSeconds != null) {
            wh.setLastPositionSeconds(position);
        }
        wh.setWatchedAt(now);
        wh.setCompleted(duration != null && duration > 0
                && wh.getWatchDurationSeconds() >= COMPLETED_RATIO * duration);
        watchHistoryRepository.save(wh);

        cache.evict(userId);
        int savedPos = wh.getLastPositionSeconds() != null ? wh.getLastPositionSeconds() : 0;
        return new ProgressResponse(wh.getWatchDurationSeconds(), savedPos, duration, wh.isCompleted());
    }

    public ProgressResponse getProgress(Long userId, String videoId) {
        Video video = LikeService.requireCompleted(videoRepository, videoId);
        Integer duration = video.getDurationSeconds();
        if (userId == null) {
            return new ProgressResponse(0, 0, duration, false);
        }
        return watchHistoryRepository.findFirstByUser_IdAndVideo_IdOrderByWatchedAtDesc(userId, videoId)
                .map(wh -> {
                    int pos = wh.getLastPositionSeconds() != null ? wh.getLastPositionSeconds() : 0;
                    // Đã xem gần hết thì lần mở sau phát lại từ đầu
                    if (wh.isCompleted() || (duration != null && duration > 0 && pos >= duration - 5)) {
                        pos = 0;
                    }
                    return new ProgressResponse(wh.getWatchDurationSeconds(), pos, duration, wh.isCompleted());
                })
                .orElseGet(() -> new ProgressResponse(0, 0, duration, false));
    }
}
