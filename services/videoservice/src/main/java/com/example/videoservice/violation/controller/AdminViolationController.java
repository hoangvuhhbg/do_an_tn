package com.example.videoservice.violation.controller;

import com.example.videoservice.security.CurrentUser;
import com.example.videoservice.violation.dto.AdminNoteRequest;
import com.example.videoservice.violation.dto.AdminVideoDTO;
import com.example.videoservice.violation.dto.ViolationDTO;
import com.example.videoservice.violation.service.ViolationService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** API quản trị viên (role ADMIN, cấu hình ở SecurityConfig: /api/v1/admin/**). */
@RestController
@RequestMapping("/api/v1/admin/violations")
@RequiredArgsConstructor
public class AdminViolationController {

    private final ViolationService service;

    @GetMapping
    public List<ViolationDTO> list(@RequestParam(required = false) String status) {
        return service.list(status);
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
    public ViolationDTO reject(@PathVariable Long id, @RequestBody(required = false) AdminNoteRequest body) {
        return service.reject(CurrentUser.requireId(), id, body == null ? null : body.adminNote());
    }
}
