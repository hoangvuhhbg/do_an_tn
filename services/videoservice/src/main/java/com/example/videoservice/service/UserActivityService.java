package com.example.videoservice.service;

import com.example.videoservice.dto.HistoryItemDTO;
import com.example.videoservice.dto.LikedItemDTO;
import com.example.videoservice.dto.PageDTO;
import com.example.videoservice.dto.VideoCardDTO;
import com.example.videoservice.repository.LikeRepository;
import com.example.videoservice.repository.WatchHistoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Lịch sử xem và video đã thích. Đây cũng là dữ liệu đầu vào của gợi ý,
 * nên người dùng xóa lịch sử thì gợi ý đổi theo.
 */
@Service
@RequiredArgsConstructor
public class UserActivityService {

    static final int MAX_SIZE = 60;

    private final WatchHistoryRepository watchHistoryRepository;
    private final LikeRepository likeRepository;
    private final RecommendationService recommendationService;
    private final RecommendationCache cache;

    @Transactional(readOnly = true)
    public PageDTO<HistoryItemDTO> history(Long userId, int page, int size) {
        int s = clamp(size);
        List<Object[]> rows = watchHistoryRepository.findHistoryRows(userId, s + 1, (long) Math.max(page, 0) * s);
        boolean hasMore = rows.size() > s;
        rows = rows.subList(0, Math.min(rows.size(), s));
        Map<String, VideoCardDTO> cards = cardsFor(rows);
        List<HistoryItemDTO> items = new ArrayList<>();
        for (Object[] r : rows) {
            VideoCardDTO card = cards.get((String) r[0]);
            if (card == null) continue;
            int total = r[2] == null ? 0 : ((Number) r[2]).intValue();
            int watched = card.durationSeconds() == null ? total : Math.min(total, card.durationSeconds());
            int rawPos = r[4] == null ? 0 : ((Number) r[4]).intValue();
            int pos = card.durationSeconds() == null ? Math.max(0, rawPos) : Math.min(Math.max(0, rawPos), card.durationSeconds());
            items.add(new HistoryItemDTO(card, toLocalDateTime(r[1]), watched, Boolean.TRUE.equals(r[3]), pos));
        }
        return new PageDTO<>(items, hasMore);
    }

    @Transactional(readOnly = true)
    public PageDTO<LikedItemDTO> likes(Long userId, int page, int size) {
        int s = clamp(size);
        List<Object[]> rows = likeRepository.findLikedRows(userId, s + 1, (long) Math.max(page, 0) * s);
        boolean hasMore = rows.size() > s;
        rows = rows.subList(0, Math.min(rows.size(), s));
        Map<String, VideoCardDTO> cards = cardsFor(rows);
        List<LikedItemDTO> items = new ArrayList<>();
        for (Object[] r : rows) {
            VideoCardDTO card = cards.get((String) r[0]);
            if (card != null) items.add(new LikedItemDTO(card, toLocalDateTime(r[1])));
        }
        return new PageDTO<>(items, hasMore);
    }

    /** Xóa video khỏi lịch sử, xóa luôn cache gợi ý. Trả số lượt xem đã xóa. */
    @Transactional
    public int removeFromHistory(Long userId, String videoId) {
        int n = watchHistoryRepository.deleteByUserAndVideo(userId, videoId);
        cache.evict(userId);
        return n;
    }

    private Map<String, VideoCardDTO> cardsFor(List<Object[]> rows) {
        List<String> ids = rows.stream().map(r -> (String) r[0]).toList();
        return recommendationService.getVideosByIds(ids).stream()
                .collect(Collectors.toMap(VideoCardDTO::id, Function.identity(), (a, b) -> a));
    }

    private static int clamp(int size) {
        return Math.max(1, Math.min(size, MAX_SIZE));
    }

    private static LocalDateTime toLocalDateTime(Object o) {
        if (o instanceof LocalDateTime t) return t;
        if (o instanceof Timestamp t) return t.toLocalDateTime();
        return null;
    }
}
