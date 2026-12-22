package com.example.videoservice.controller;

import com.example.videoservice.dto.LikeStatusDTO;
import com.example.videoservice.dto.ProgressRequest;
import com.example.videoservice.dto.ProgressResponse;
import com.example.videoservice.service.LikeService;
import com.example.videoservice.service.ViewCountService;
import com.example.videoservice.service.WatchHistoryService;
import com.example.videoservice.security.AuthUser;
import com.example.videoservice.security.CurrentUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Thích video và ghi tiến độ xem. */
@RestController
@RequestMapping("/api/v1/videos/{videoId}")
@RequiredArgsConstructor
public class VideoInteractionController {

    private final LikeService likeService;
    private final WatchHistoryService watchHistoryService;
    private final ViewCountService viewCountService;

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

    /** Lấy tiến độ và vị trí xem dở gần nhất của user hiện tại. */
    @GetMapping("/progress")
    public ProgressResponse getProgress(@PathVariable String videoId) {
        return watchHistoryService.getProgress(
                CurrentUser.get().map(AuthUser::userId).orElse(null), videoId);
    }

    /** Ghi tiến độ xem: { "watchedSeconds": số giây xem thêm từ lần gửi trước, "positionSeconds": vị trí hiện tại } (cần đăng nhập). */
    @PostMapping("/progress")
    public ProgressResponse progress(@PathVariable String videoId, @Valid @RequestBody ProgressRequest body) {
        return watchHistoryService.recordProgress(
                CurrentUser.requireId(), videoId, body.watchedSeconds(), body.positionSeconds());
    }

    /** Ghi nhận lượt xem chung cho cả user đã đăng nhập và khách (chỉ tính vào Redis, không lưu WatchHistory). */
    @PostMapping("/view")
    public ResponseEntity<Void> recordView(@PathVariable String videoId, HttpServletRequest request) {
        String viewerKey = CurrentUser.get()
                .map(u -> "u:" + u.userId())
                .orElseGet(() -> {
                    String forwarded = request.getHeader("X-Forwarded-For");
                    String ip = (forwarded != null && !forwarded.isBlank())
                            ? forwarded.split(",")[0].trim()
                            : request.getRemoteAddr();
                    String ua = request.getHeader("User-Agent");
                    return "g:" + ViewCountService.shortHash(ip + "|" + (ua != null ? ua : ""));
                });
        viewCountService.recordView(videoId, viewerKey);
        return ResponseEntity.noContent().build();
    }
}
