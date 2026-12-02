package com.example.videoservice.violation.controller;

import com.example.videoservice.security.CurrentUser;
import com.example.videoservice.violation.dto.ViolationDTO;
import com.example.videoservice.violation.dto.ViolationRequest;
import com.example.videoservice.violation.service.ViolationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** Người dùng gửi báo cáo vi phạm (cần JWT, cấu hình ở SecurityConfig). */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ViolationController {

    private final ViolationService service;

    @PostMapping("/videos/{videoId}/violations")
    @ResponseStatus(HttpStatus.CREATED)
    public ViolationDTO report(@PathVariable String videoId, @RequestBody ViolationRequest body) {
        return service.report(CurrentUser.requireId(), videoId, body.reason(), body.description());
    }
}
