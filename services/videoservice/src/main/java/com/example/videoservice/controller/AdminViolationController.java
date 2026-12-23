package com.example.videoservice.controller;

import com.example.videoservice.security.CurrentUser;
import com.example.videoservice.dto.AdminNoteRequest;
import com.example.videoservice.dto.AdminVideoDTO;
import com.example.videoservice.dto.RejectReportRequest;
import com.example.videoservice.dto.ReportDashboardDTO;
import com.example.videoservice.dto.ReporterDTO;
import com.example.videoservice.dto.ViolationDTO;
import com.example.videoservice.service.ReportStatsService;
import com.example.videoservice.service.ViolationService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** API quản lý vi phạm, chỉ ADMIN (cấu hình ở SecurityConfig). */
@RestController
@RequestMapping("/api/v1/admin/violations")
@RequiredArgsConstructor
public class AdminViolationController {

    private final ViolationService service;
    private final ReportStatsService statsService;

    @GetMapping
    public List<ViolationDTO> list(@RequestParam(required = false) String status,
                                   @RequestParam(required = false) Long reporterId) {
        return service.list(status, reporterId);
    }

    /** Xếp hạng người báo cáo sai nhiều nhất. */
    @GetMapping("/reporters")
    public List<ReporterDTO> reporters(@RequestParam(defaultValue = "50") int limit) {
        return statsService.ranking(limit);
    }

    /** Số liệu trang thống kê. */
    @GetMapping("/stats")
    public ReportDashboardDTO stats(@RequestParam(defaultValue = "30") int days) {
        return statsService.dashboard(days);
    }

    @GetMapping("/{id}/video")
    public AdminVideoDTO video(@PathVariable Long id) {
        return service.getVideoForAdmin(id);
    }

    @PostMapping("/{id}/resolve")
    public ViolationDTO resolve(@PathVariable Long id, @RequestBody(required = false) AdminNoteRequest body) {
        return service.resolve(CurrentUser.requireId(), id, body == null ? null : body.adminNote());
    }

    @PostMapping("/{id}/reject")
    public ViolationDTO reject(@PathVariable Long id, @RequestBody(required = false) RejectReportRequest body) {
        return service.reject(CurrentUser.requireId(), id, body == null ? null : body.adminNote(),
                body != null && body.abusive());
    }
}
