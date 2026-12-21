package com.example.videoservice.controller;

import com.example.videoservice.dto.RecommendationResponse;
import com.example.videoservice.dto.VideoCardDTO;
import com.example.videoservice.service.RecommendationService;
import com.example.videoservice.security.AuthUser;
import com.example.videoservice.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Gợi ý ở trang chủ và video liên quan. */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class RecommendationController {

    static final int MAX_LIMIT = 50;

    private final RecommendationService recommendationService;

    /** Không đăng nhập, chưa có lịch sử hoặc FastAPI lỗi thì trả video phổ biến. */
    @GetMapping("/recommendations")
    public RecommendationResponse recommendations(@RequestParam(defaultValue = "10") int limit) {
        return recommendationService.forUser(CurrentUser.get().map(AuthUser::userId), clamp(limit));
    }

    @GetMapping("/videos/{videoId}/related")
    public RecommendationResponse related(@PathVariable String videoId,
                                          @RequestParam(defaultValue = "10") int limit) {
        return recommendationService.related(videoId, clamp(limit));
    }

    /** Video phổ biến 30 ngày, có thể lọc theo thể loại (vd. "Sci-Fi"). */
    @GetMapping("/videos/popular")
    public List<VideoCardDTO> popular(@RequestParam(defaultValue = "24") int limit,
                                      @RequestParam(required = false) String genre) {
        return recommendationService.popularByGenre(genre, clamp(limit));
    }

    static int clamp(int limit) {
        return Math.max(1, Math.min(limit, MAX_LIMIT));
    }
}
