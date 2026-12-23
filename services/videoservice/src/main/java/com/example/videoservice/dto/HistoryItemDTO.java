package com.example.videoservice.dto;

import java.time.LocalDateTime;

/** Một video trong "Lịch sử xem": lần xem gần nhất, tổng giây đã xem, vị trí dừng gần nhất và đã xem hết chưa. */
public record HistoryItemDTO(VideoCardDTO video, LocalDateTime watchedAt, int watchDurationSeconds, boolean completed,
                             int positionSeconds) {
    public HistoryItemDTO(VideoCardDTO video, LocalDateTime watchedAt, int watchDurationSeconds, boolean completed) {
        this(video, watchedAt, watchDurationSeconds, completed, 0);
    }
}
