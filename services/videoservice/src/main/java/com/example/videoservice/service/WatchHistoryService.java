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
 * Ghi tiến độ xem. Mỗi lần trình phát gửi số giây xem thêm từ lần gửi trước. Nếu bản ghi gần nhất
 * mới trong 30 phút thì cộng dồn vào nó (tối đa bằng thời lượng video), không thì tạo lượt xem mới.
 * Nhờ cộng dồn, tải lại trang rồi xem tiếp vẫn được tính đủ.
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
    private final InteractionLock interactionLock;

    @Transactional
    public ProgressResponse recordProgress(Long userId, String videoId, double watchedSeconds, Double positionSeconds) {
        Video video = LikeService.requireCompleted(videoRepository, videoId);
        Integer duration = video.getDurationSeconds();
        // giới hạn trước khi ép về int, nếu không số quá lớn sẽ thành số âm
        int max = duration != null && duration > 0 ? duration : Integer.MAX_VALUE;
        int watched = (int) Math.min(Math.round(watchedSeconds), max);
        int position = positionSeconds != null ? (int) Math.floor(positionSeconds) : 0;
        if (duration != null && duration > 0) {
            position = Math.min(Math.max(position, 0), duration);
        } else {
            position = Math.max(position, 0);
        }
        interactionLock.lock("progress", userId, videoId);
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
            wh.setWatchDurationSeconds((int) Math.min((long) wh.getWatchDurationSeconds() + watched, max));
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
