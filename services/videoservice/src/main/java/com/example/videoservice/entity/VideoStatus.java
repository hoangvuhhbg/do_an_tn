package com.example.videoservice.entity;

/**
 * Trạng thái video (quyết định A5). Cột Video.status vẫn là String để không phải sửa worker;
 * dùng VideoStatus.X.name() khi so sánh/gán.
 * BLOCKED: bị khóa do vi phạm. Danh sách, tìm kiếm, gợi ý chỉ lấy COMPLETED.
 */
public enum VideoStatus {
    PENDING,
    PROCESSING,
    COMPLETED,
    FAILED,
    BLOCKED
}
