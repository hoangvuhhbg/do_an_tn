package com.example.videoservice.dto;

import java.time.LocalDateTime;

/** Một bản ghi video bị lỗi (FAILED) hiển thị trong lịch sử lỗi cho Admin. */
public record FailedUploadDTO(
        String id,
        String title,
        Long uploaderId,
        String uploaderUsername,
        String uploaderDisplayName,
        String failReason,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
