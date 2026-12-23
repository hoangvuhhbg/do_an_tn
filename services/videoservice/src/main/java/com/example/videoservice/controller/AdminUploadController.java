package com.example.videoservice.controller;

import com.example.videoservice.dto.FailedUploadDTO;
import com.example.videoservice.dto.UploadStatsDTO;
import com.example.videoservice.service.AdminUploadStatsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** API thống kê upload và lịch sử upload lỗi, chỉ ADMIN (cấu hình ở SecurityConfig). */
@RestController
@RequestMapping("/api/v1/admin/uploads")
@RequiredArgsConstructor
public class AdminUploadController {

    private final AdminUploadStatsService statsService;

    @GetMapping("/stats")
    public UploadStatsDTO stats(@RequestParam(defaultValue = "30") int days) {
        return statsService.getStats(days);
    }

    @GetMapping("/failed")
    public List<FailedUploadDTO> failed(@RequestParam(defaultValue = "50") int limit) {
        return statsService.listFailedUploads(limit);
    }
}
