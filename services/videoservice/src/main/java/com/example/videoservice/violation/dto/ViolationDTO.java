package com.example.videoservice.violation.dto;

import java.time.LocalDateTime;

/** Một dòng trong danh sách báo cáo của admin. */
public record ViolationDTO(Long id,
                           VideoInfo video,
                           String reporter,
                           String reason,
                           String reasonLabel,
                           String description,
                           String status,
                           String adminNote,
                           LocalDateTime createdAt,
                           LocalDateTime resolvedAt) {

    public record VideoInfo(String id, String title, String status, String thumbnailUrl) {
    }
}
