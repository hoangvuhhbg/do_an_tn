package com.example.videoservice.entity;

/**
 * Trạng thái video. Cột status vẫn để String cho khỏi sửa worker, so sánh bằng VideoStatus.X.name().
 * BLOCKED là bị khóa do vi phạm. Danh sách, tìm kiếm và gợi ý chỉ lấy COMPLETED.
 */
public enum VideoStatus {
    DRAFT,
    PROCESSING,
    COMPLETED,
    FAILED,
    BLOCKED,
    DELETED
}
