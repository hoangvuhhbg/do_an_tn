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


    @PostMapping("/like")
    public LikeStatusDTO toggleLike(@PathVariable String videoId) {
        return likeService.toggle(CurrentUser.requireId(), videoId);
    }


    @GetMapping("/like")
    public LikeStatusDTO likeStatus(@PathVariable String videoId) {
        return likeService.status(CurrentUser.get().map(AuthUser::userId).orElse(null), videoId);
    }


    @GetMapping("/progress")
    public ProgressResponse getProgress(@PathVariable String videoId) {
        return watchHistoryService.getProgress(
                CurrentUser.get().map(AuthUser::userId).orElse(null), videoId);
    }

    @PostMapping("/progress")
    public ProgressResponse progress(@PathVariable String videoId, @Valid @RequestBody ProgressRequest body) {
        return watchHistoryService.recordProgress(
                CurrentUser.requireId(), videoId, body.watchedSeconds(), body.positionSeconds());
    }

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
