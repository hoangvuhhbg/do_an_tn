package com.example.videoservice.entity;

/** Trạng thái báo cáo. */
public enum ViolationStatus {
    PENDING,    // chờ xử lý
    RESOLVED,   // đã xử lý (video bị khóa)
    REJECTED    // đã bác bỏ (không vi phạm)
}
