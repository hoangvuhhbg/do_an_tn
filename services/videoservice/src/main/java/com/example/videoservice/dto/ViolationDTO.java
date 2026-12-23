package com.example.videoservice.dto;

import java.time.LocalDateTime;

/** Một dòng trong danh sách báo cáo của admin. alerts chỉ có ở danh sách, null ở các API khác. */
public record ViolationDTO(Long id,
                           VideoInfo video,
                           String reporter,
                           String reason,
                           String reasonLabel,
                           String description,
                           String status,
                           String adminNote,
                           boolean abusive,
                           LocalDateTime createdAt,
                           LocalDateTime resolvedAt,
                           ReportAlertsDTO alerts) {

    public record VideoInfo(String id, String title, String status, String thumbnailUrl) {
    }
}
