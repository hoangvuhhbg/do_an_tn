package com.example.videoservice.service;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Optional;

/**
 * Gọi Recommendation Service (FastAPI). Lỗi hoặc quá thời gian thì ghi log và trả rỗng,
 * bên gọi sẽ lấy video phổ biến.
 */
@Component
@Slf4j
public class RecommendationClient {

    private final RestClient restClient;

    public RecommendationClient(@Value("${services.recommendation.url:http://localhost:8000}") String baseUrl,
                                @Value("${services.recommendation.timeout-ms:2000}") int timeoutMs) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restClient = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    /** Dữ liệu FastAPI trả về, items chỉ có ở gợi ý cá nhân. */
    record IdsResponse(@JsonProperty("video_ids") List<String> videoIds, List<ItemResponse> items) {
    }

    record ItemResponse(@JsonProperty("video_id") String videoId,
                        @JsonProperty("match_score") Double matchScore,
                        @JsonProperty("reason_title") String reasonTitle) {
    }

    /** Một video gợi ý cá nhân kèm giải thích; reasonTitle/matchScore có thể null (FastAPI bản cũ). */
    public record RecItem(String id, String reasonTitle, Double matchScore) {
    }

    public List<String> getRecommendedVideoIds(Long userId, int limit) {
        return getRecommendations(userId, limit).stream().map(RecItem::id).toList();
    }

    /** Gợi ý cá nhân kèm lý do, lỗi thì trả rỗng. */
    public List<RecItem> getRecommendations(Long userId, int limit) {
        try {
            IdsResponse body = restClient.get().uri("/recommendations/users/{userId}?limit={limit}", userId, limit)
                    .retrieve().body(IdsResponse.class);
            if (body == null) return List.of();
            if (body.items() != null) {
                return body.items().stream()
                        .map(i -> new RecItem(i.videoId(), i.reasonTitle(), i.matchScore())).toList();
            }
            return body.videoIds() == null ? List.of()
                    : body.videoIds().stream().map(id -> new RecItem(id, null, null)).toList();
        } catch (Exception e) {
            log.warn("Recommendation Service lỗi (gợi ý user {}): {}", userId, e.getMessage());
            return List.of();
        }
    }

    public List<String> getRelatedVideoIds(String videoId, int limit) {
        return getIds("/recommendations/videos/{videoId}/related?limit={limit}", videoId, limit);
    }

    /**
     * Tìm video theo nghĩa. Optional.empty() là FastAPI lỗi,
     * còn danh sách rỗng là chạy được nhưng không có kết quả.
     */
    public Optional<List<String>> searchVideoIds(String query, int limit) {
        try {
            IdsResponse body = restClient.get().uri("/search/videos?q={q}&limit={limit}", query, limit)
                    .retrieve().body(IdsResponse.class);
            if (body != null && body.videoIds() != null) {
                return Optional.of(body.videoIds());
            }
            log.warn("Recommendation Service trả nội dung không hợp lệ (tìm kiếm)");
        } catch (Exception e) {
            log.warn("Recommendation Service lỗi (tìm kiếm), chỉ khớp tiêu đề: {}", e.getMessage());
        }
        return Optional.empty();
    }

    /** Nhờ FastAPI tạo embedding cho video. */
    public boolean createEmbedding(String videoId) {
        try {
            restClient.post().uri("/embeddings/{videoId}", videoId).retrieve().toBodilessEntity();
            return true;
        } catch (Exception e) {
            log.warn("Không tạo được embedding cho video {}: {}", videoId, e.getMessage());
            return false;
        }
    }

    private List<String> getIds(String uri, Object id, int limit) {
        try {
            IdsResponse body = restClient.get().uri(uri, id, limit).retrieve().body(IdsResponse.class);
            return body == null || body.videoIds() == null ? List.of() : body.videoIds();
        } catch (Exception e) {
            log.warn("Recommendation Service lỗi ({} {}): {}", uri, id, e.getMessage());
            return List.of();
        }
    }
}
