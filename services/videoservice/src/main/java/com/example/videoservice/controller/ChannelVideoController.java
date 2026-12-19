package com.example.videoservice.controller;

import com.example.videoservice.dto.PageDTO;
import com.example.videoservice.dto.VideoCardDTO;
import com.example.videoservice.service.ChannelVideoService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** Video của một kênh (trang kênh). Công khai, không cần JWT (quyết định mục I). */
@RestController
@RequestMapping("/api/v1/videos")
@RequiredArgsConstructor
public class ChannelVideoController {

    private final ChannelVideoService service;

    @GetMapping("/by-channel/{channelId}")
    public PageDTO<VideoCardDTO> byChannel(@PathVariable Long channelId,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "24") int size) {
        return service.videosOf(channelId, page, size);
    }
}
