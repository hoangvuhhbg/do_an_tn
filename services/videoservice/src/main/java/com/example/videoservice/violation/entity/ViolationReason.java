package com.example.videoservice.violation.entity;

/** Lý do báo cáo cố định (quyết định C2). */
public enum ViolationReason {
    COPYRIGHT("Vi phạm bản quyền"),
    NOT_FOR_CHILDREN("Không phù hợp với trẻ em"),
    VIOLENCE("Nội dung bạo lực"),
    SPAM("Spam"),
    OTHER("Khác");

    private final String label;

    ViolationReason(String label) { this.label = label; }

    public String label() { return label; }
}
