package com.example.videoservice.dto;

import java.time.LocalDateTime;

/**
 * Thống kê một người báo cáo, chỉ tính báo cáo đã xử lý trong khoảng thời gian xét.
 * rejected gồm cả abusive. rank null nếu không nằm trong bảng xếp hạng.
 * abuseMarks: số lần bị đánh dấu lạm dụng còn hiệu lực; suspendedUntil null nếu không bị khóa.
 */
public record ReporterDTO(Long id,
                          String username,
                          Integer rank,
                          int upheld,
                          int rejected,
                          int abusive,
                          int wrongPercent,
                          int abuseMarks,
                          LocalDateTime suspendedUntil) {
}
