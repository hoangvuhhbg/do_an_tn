package com.example.videoservice.recommendation.controller;

import com.example.videoservice.recommendation.dto.LikeStatusDTO;
import com.example.videoservice.recommendation.dto.ProgressRequest;
import com.example.videoservice.recommendation.dto.ProgressResponse;
import com.example.videoservice.recommendation.service.LikeService;
import com.example.videoservice.recommendation.service.WatchHistoryService;
import com.example.videoservice.security.AuthUser;
import com.example.videoservice.security.CurrentUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** Tương tác của người dùng với video: thích (toggle) và ghi tiến độ xem. */
@RestController
@RequestMapping("/api/v1/videos/{videoId}")
@RequiredArgsConstructor
public class VideoInteractionController {

    private final LikeService likeService;
    private final WatchHistoryService watchHistoryService;

    /** Thích / bỏ thích (cần đăng nhập). */
    @PostMapping("/like")
    public LikeStatusDTO toggleLike(@PathVariable String videoId) {
        return likeService.toggle(CurrentUser.requireId(), videoId);
    }

    /** Trạng thái thích của user hiện tại (khách: liked = false) và tổng lượt thích. */
    @GetMapping("/like")
    public LikeStatusDTO likeStatus(@PathVariable String videoId) {
        return likeService.status(CurrentUser.get().map(AuthUser::userId).orElse(null), videoId);
    }

    /** Ghi tiến độ xem: { "watchedSeconds": số giây thật lấy từ trình phát } (cần đăng nhập). */
    @PostMapping("/progress")
    public ProgressResponse progress(@PathVariable String videoId, @Valid @RequestBody ProgressRequest body) {
        return watchHistoryService.recordProgress(CurrentUser.requireId(), videoId, body.watchedSeconds());
    }
}
