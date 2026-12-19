package com.example.videoservice.service;

import com.example.videoservice.dto.SearchResponse;
import com.example.videoservice.repository.SearchVideoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

/**
 * Tìm kiếm video (quyết định mục G): video khớp tiêu đề đứng trước, sau đó là video gần nghĩa với từ khóa, bỏ trùng.
 * FastAPI lỗi → chỉ còn phần khớp tiêu đề, cùng tinh thần dự phòng của module gợi ý (D3).
 */
@Service
@RequiredArgsConstructor
public class SearchService {

    /** Bằng giới hạn của tham số q bên FastAPI (GET /search/videos). */
    static final int MAX_QUERY_LENGTH = 200;
    private static final String KEYWORD_ZSET_KEY = "search:keywords";

    private final RecommendationClient client;
    private final SearchVideoRepository searchRepository;
    private final RecommendationService recommendationService;
    private final StringRedisTemplate redisTemplate;

    public SearchResponse search(String rawQuery, int limit) {
        String q = normalize(rawQuery);

        try {
            recordSearchKeyword(q);
        } catch (Exception ignored) {
        }

        Set<String> ids = new LinkedHashSet<>(searchRepository.findIdsByTitle(q, limit));
        Optional<List<String>> semantic = client.searchVideoIds(q, limit);   // rỗng (empty) = FastAPI lỗi
        semantic.ifPresent(ids::addAll);
        return new SearchResponse(
                semantic.isPresent() ? SearchResponse.SEMANTIC : SearchResponse.TITLE,
                recommendationService.getVideosByIds(ids.stream().limit(limit).toList()));
    }

    private void recordSearchKeyword(String rawKeyword) {
        String keyword = normalizeKeyword(rawKeyword);
        if (keyword.length() < 2) return;
        redisTemplate.opsForZSet().incrementScore(KEYWORD_ZSET_KEY, keyword, 1.0);
    }

    public List<String> getSuggestions(String rawQuery, int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 20);
        String prefix = normalizeKeyword(rawQuery);

        if (prefix.isEmpty()) {
            Set<String> top = redisTemplate.opsForZSet()
                    .reverseRange(KEYWORD_ZSET_KEY, 0, safeLimit - 1);
            return top != null ? new ArrayList<>(top) : List.of();
        }

        List<ZSetOperations.TypedTuple<String>> matched = new ArrayList<>();
        ScanOptions options = ScanOptions.scanOptions()
                .match(escapeGlob(prefix) + "*")
                .count(200)
                .build();

        try (Cursor<ZSetOperations.TypedTuple<String>> cursor =
                     redisTemplate.opsForZSet().scan(KEYWORD_ZSET_KEY, options)) {
            while (cursor.hasNext()) {
                matched.add(cursor.next());
            }
        }

        return matched.stream()
                .sorted(Comparator.comparingDouble(
                        (ZSetOperations.TypedTuple<String> t) -> t.getScore() != null ? t.getScore() : 0.0
                ).reversed())
                .limit(safeLimit)
                .map(ZSetOperations.TypedTuple::getValue)
                .toList();
    }

    /** Gộp khoảng trắng / ký tự điều khiển thành một dấu cách, bỏ ở hai đầu. Trống hoặc quá dài → 400. */
    private static String normalize(String raw) {
        String q = raw == null ? "" : raw.replaceAll("[\\s\\p{Cntrl}]+", " ").trim();
        if (q.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a search query");
        }
        if (q.length() > MAX_QUERY_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Search query must be at most " + MAX_QUERY_LENGTH + " characters");
        }
        return q;
    }

    private static String normalizeKeyword(String input) {
        if (input == null) return "";
        return Normalizer.normalize(input, Normalizer.Form.NFC)
                .trim()
                .replaceAll("\\s+", " ")
                .toLowerCase(Locale.ROOT);
    }

    private static String escapeGlob(String s) {
        return s.replace("\\", "\\\\")
                .replace("*", "\\*")
                .replace("?", "\\?")
                .replace("[", "\\[")
                .replace("]", "\\]");
    }
}