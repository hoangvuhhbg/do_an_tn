package com.example.videoservice.search.service;

import com.example.videoservice.recommendation.service.RecommendationClient;
import com.example.videoservice.recommendation.service.RecommendationService;
import com.example.videoservice.search.dto.SearchResponse;
import com.example.videoservice.search.repository.SearchVideoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashSet;
import java.util.List;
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

    private final RecommendationClient client;
    private final SearchVideoRepository searchRepository;
    private final RecommendationService recommendationService;

    public SearchResponse search(String rawQuery, int limit) {
        String q = normalize(rawQuery);
        Set<String> ids = new LinkedHashSet<>(searchRepository.findIdsByTitle(q, limit));
        Optional<List<String>> semantic = client.searchVideoIds(q, limit);   // rỗng (empty) = FastAPI lỗi
        semantic.ifPresent(ids::addAll);
        return new SearchResponse(
                semantic.isPresent() ? SearchResponse.SEMANTIC : SearchResponse.TITLE,
                recommendationService.getVideosByIds(ids.stream().limit(limit).toList()));
    }

    /** Gộp khoảng trắng / ký tự điều khiển thành một dấu cách, bỏ ở hai đầu. Trống hoặc quá dài → 400. */
    private static String normalize(String raw) {
        String q = raw == null ? "" : raw.replaceAll("[\\s\\p{Cntrl}]+", " ").trim();
        if (q.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập từ khóa tìm kiếm");
        }
        if (q.length() > MAX_QUERY_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Từ khóa tìm kiếm tối đa " + MAX_QUERY_LENGTH + " ký tự");
        }
        return q;
    }
}
