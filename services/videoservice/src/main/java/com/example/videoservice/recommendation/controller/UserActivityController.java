package com.example.videoservice.recommendation.controller;

import com.example.videoservice.recommendation.dto.HistoryItemDTO;
import com.example.videoservice.recommendation.dto.LikedItemDTO;
import com.example.videoservice.recommendation.dto.PageDTO;
import com.example.videoservice.recommendation.service.UserActivityService;
import com.example.videoservice.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** Lịch sử xem và video đã thích của user hiện tại (cần JWT: /api/v1/me/** trong SecurityConfig). */
@RestController
@RequestMapping("/api/v1/me")
@RequiredArgsConstructor
public class UserActivityController {

    private final UserActivityService service;

    @GetMapping("/history")
    public PageDTO<HistoryItemDTO> history(@RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "24") int size) {
        return service.history(CurrentUser.requireId(), page, size);
    }

    @DeleteMapping("/history/{videoId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeFromHistory(@PathVariable String videoId) {
        service.removeFromHistory(CurrentUser.requireId(), videoId);
    }

    @GetMapping("/likes")
    public PageDTO<LikedItemDTO> likes(@RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "24") int size) {
        return service.likes(CurrentUser.requireId(), page, size);
    }
}
