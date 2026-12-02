package com.example.videoservice.violation.entity;

/** Trạng thái báo cáo (quyết định C3). */
public enum ViolationStatus {
    PENDING,    // chờ xử lý
    RESOLVED,   // đã xử lý (video bị khóa)
    REJECTED    // đã bác bỏ (không vi phạm)
}
