package com.example.videoservice.service;

import com.example.videoservice.dto.RecommendationResponse;
import com.example.videoservice.dto.VideoCardDTO;
import com.example.videoservice.repository.RecommendationVideoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Nghiệp vụ gợi ý phía backend (theo sơ đồ tuần tự goi-y.md):
 * cache → RecommendationClient → VideoDAO.getVideosByIds; danh sách rỗng thì lấy video phổ biến.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RecommendationService {

    static final int POPULAR_DAYS = 30;

    /** Số id gợi ý lấy từ FastAPI và lưu cache (= MAX_LIMIT của RecommendationController). */
    static final int CACHE_SIZE = 50;

    private final RecommendationClient client;
    private final RecommendationCache cache;
    private final RecommendationVideoRepository videoRepository;

    /** Trang chủ: userId rỗng (chưa đăng nhập) → video phổ biến. */
    public RecommendationResponse forUser(Optional<Long> userId, int limit) {
        if (userId.isPresent()) {
            Long uid = userId.get();
            long version = cache.version(uid);   // đọc trước khi gọi FastAPI (xem RecommendationCache)
            List<RecommendationClient.RecItem> recs = cache.get(uid, version).orElse(null);
            if (recs == null) {
                // Luôn lấy đủ CACHE_SIZE id rồi cắt theo limit: cache không phụ thuộc limit của lần gọi đầu.
                recs = client.getRecommendations(uid, Math.max(limit, CACHE_SIZE));
                if (!recs.isEmpty()) {
                    cache.put(uid, version, recs);   // chỉ lưu khi có kết quả cá nhân (kèm lý do, D14)
                }
            }
            List<RecommendationClient.RecItem> top = recs.size() > limit ? recs.subList(0, limit) : recs;
            Map<String, RecommendationClient.RecItem> byId = new HashMap<>();
            top.forEach(r -> byId.putIfAbsent(r.id(), r));
            List<VideoCardDTO> videos = getVideosByIds(top.stream().map(RecommendationClient.RecItem::id).toList())
                    .stream()
                    .map(v -> v.withReason(byId.get(v.id()).reasonTitle(), byId.get(v.id()).matchScore()))
                    .toList();
            if (!videos.isEmpty()) {
                return new RecommendationResponse(RecommendationResponse.PERSONAL, videos);
            }
        }
        return popular(limit, null);
    }

    /** Video liên quan; FastAPI lỗi/không có kết quả → video phổ biến (trừ chính video đang xem). */
    public RecommendationResponse related(String videoId, int limit) {
        List<VideoCardDTO> videos = getVideosByIds(client.getRelatedVideoIds(videoId, limit));
        videos.removeIf(v -> v.id().equals(videoId));
        if (!videos.isEmpty()) {
            return new RecommendationResponse(RecommendationResponse.RELATED, videos);
        }
        return popular(limit, videoId);
    }

    public RecommendationResponse popular(int limit, String excludeId) {
        LocalDateTime since = LocalDateTime.now().minusDays(POPULAR_DAYS);
        List<String> ids = videoRepository.findPopularIds(since, excludeId == null ? "" : excludeId, limit);
        return new RecommendationResponse(RecommendationResponse.POPULAR, getVideosByIds(ids));
    }

    /** Video phổ biến, lọc theo thể loại nếu có (trang chủ: hàng theo thể loại, chip lọc). */
    public List<VideoCardDTO> popularByGenre(String genre, int limit) {
        if (genre == null || genre.isBlank()) {
            return popular(limit, null).videos();
        }
        LocalDateTime since = LocalDateTime.now().minusDays(POPULAR_DAYS);
        return getVideosByIds(videoRepository.findPopularIdsByGenre(since, genre.trim(), limit));
    }

    /** VideoDAO.getVideosByIds: giữ đúng thứ tự của ids, bỏ video không còn COMPLETED. */
    public List<VideoCardDTO> getVideosByIds(List<String> ids) {
        if (ids == null || ids.isEmpty()) {
            return new ArrayList<>();
        }
        Map<String, VideoCardDTO> byId = new HashMap<>();
        for (Object[] r : videoRepository.findCardRows(ids)) {
            VideoCardDTO card = new VideoCardDTO(
                    (String) r[0], (String) r[1], (String) r[2], (String) r[3],
                    r[4] == null ? 0 : ((Number) r[4]).longValue(),
                    r[5] == null ? null : ((Number) r[5]).intValue(),
                    toLocalDateTime(r[6]),
                    (String) r[7], null, null, (String) r[8],
                    r[9] == null ? null : ((Number) r[9]).longValue());
            byId.put(card.id(), card);
        }
        List<VideoCardDTO> result = new ArrayList<>();
        for (String id : new LinkedHashSet<>(ids)) {
            VideoCardDTO card = byId.get(id);
            if (card != null) {
                result.add(card);
            }
        }
        return result;
    }

    private static LocalDateTime toLocalDateTime(Object o) {
        if (o instanceof LocalDateTime t) return t;
        if (o instanceof Timestamp t) return t.toLocalDateTime();
        return null;
    }
}
