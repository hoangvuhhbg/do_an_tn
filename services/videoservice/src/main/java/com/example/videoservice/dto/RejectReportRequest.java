package com.example.videoservice.dto;

/** abusive = admin kết luận người báo cáo cố tình báo sai. */
public record RejectReportRequest(String adminNote, boolean abusive) {
}
