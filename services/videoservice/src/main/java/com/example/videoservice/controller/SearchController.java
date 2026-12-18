package com.example.videoservice.controller;

import com.example.videoservice.dto.SearchResponse;
import com.example.videoservice.service.SearchService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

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

    @GetMapping("/suggestions")
    public ResponseEntity<List<String>> getSuggestions(
            @RequestParam(value = "q", defaultValue = "") String q,
            @RequestParam(value = "limit", defaultValue = "8") int limit
    ) {
        return ResponseEntity.ok(searchService.getSuggestions(q, limit));
    }
}
