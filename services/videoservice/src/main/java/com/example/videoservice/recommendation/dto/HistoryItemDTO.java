package com.example.videoservice.recommendation.dto;

import java.time.LocalDateTime;

/** Một video trong "Lịch sử xem": lần xem gần nhất, số giây đã xem (tối đa bằng thời lượng), đã xem hết chưa. */
public record HistoryItemDTO(VideoCardDTO video, LocalDateTime watchedAt, int watchDurationSeconds, boolean completed) {
}
