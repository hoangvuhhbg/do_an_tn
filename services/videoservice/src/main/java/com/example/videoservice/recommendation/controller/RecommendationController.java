package com.example.videoservice.recommendation.controller;

import com.example.videoservice.recommendation.dto.RecommendationResponse;
import com.example.videoservice.recommendation.dto.VideoCardDTO;
import com.example.videoservice.recommendation.service.RecommendationService;
import com.example.videoservice.security.AuthUser;
import com.example.videoservice.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** RestController của module gợi ý: trang chủ "Đề xuất cho bạn" và "Video liên quan". */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class RecommendationController {

    static final int MAX_LIMIT = 50;

    private final RecommendationService recommendationService;

    /** Có JWT → gợi ý cá nhân; không có JWT / chưa có lịch sử / FastAPI lỗi → video phổ biến. */
    @GetMapping("/recommendations")
    public RecommendationResponse recommendations(@RequestParam(defaultValue = "10") int limit) {
        return recommendationService.forUser(CurrentUser.get().map(AuthUser::userId), clamp(limit));
    }

    @GetMapping("/videos/{videoId}/related")
    public RecommendationResponse related(@PathVariable String videoId,
                                          @RequestParam(defaultValue = "10") int limit) {
        return recommendationService.related(videoId, clamp(limit));
    }

    /** Video phổ biến (30 ngày), lọc theo thể loại tùy chọn (tên gốc MovieLens, vd. "Sci-Fi"). Công khai. */
    @GetMapping("/videos/popular")
    public List<VideoCardDTO> popular(@RequestParam(defaultValue = "24") int limit,
                                      @RequestParam(required = false) String genre) {
        return recommendationService.popularByGenre(genre, clamp(limit));
    }

    static int clamp(int limit) {
        return Math.max(1, Math.min(limit, MAX_LIMIT));
    }
}
