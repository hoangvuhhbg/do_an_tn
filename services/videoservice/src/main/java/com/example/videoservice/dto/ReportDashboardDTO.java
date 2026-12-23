package com.example.videoservice.dto;

import java.time.LocalDate;
import java.util.List;

/**
 * Số liệu trang thống kê báo cáo trong {@code days} ngày gần nhất (pending là số hiện tại).
 * rejectedPercent, avgHandleHours null khi chưa xử lý báo cáo nào.
 */
public record ReportDashboardDTO(int days,
                                 int pending,
                                 int handled,
                                 Integer rejectedPercent,
                                 Double avgHandleHours,
                                 List<Day> daily,
                                 List<Outcome> reasons,
                                 List<ReporterDTO> topReporters,
                                 List<Outcome> topChannels) {

    public record Day(LocalDate date, int count) {
    }

    /** Một thanh chia ba phần. key là mã lý do hoặc id kênh. */
    public record Outcome(String key, String label, int upheld, int rejected, int pending) {
    }
}
