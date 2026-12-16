package com.example.videoservice.search.controller;

import com.example.videoservice.search.dto.SearchResponse;
import com.example.videoservice.search.service.SearchService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** RestController của module tìm kiếm. Công khai, không cần đăng nhập. */
@RestController
@RequestMapping("/api/v1/videos")
@RequiredArgsConstructor
public class SearchController {

    static final int MAX_LIMIT = 50;

    private final SearchService searchService;

    @GetMapping("/search")
    public SearchResponse search(@RequestParam(defaultValue = "") String q,
                                 @RequestParam(defaultValue = "24") int limit) {
        return searchService.search(q, Math.max(1, Math.min(limit, MAX_LIMIT)));
    }
}
