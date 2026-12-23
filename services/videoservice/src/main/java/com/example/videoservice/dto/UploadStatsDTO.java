package com.example.videoservice.dto;

import java.util.List;

/** Thống kê tổng quan quá trình upload và chuyển mã video cho Admin. */
public record UploadStatsDTO(
        long total,
        long completed,
        long failed,
        long processing,
        long draft,
        long blocked,
        long deleted,
        double successRate,
        double failureRate,
        List<DailyUploadStat> daily
) {
    public record DailyUploadStat(String date, long total, long completed, long failed) {}
}
