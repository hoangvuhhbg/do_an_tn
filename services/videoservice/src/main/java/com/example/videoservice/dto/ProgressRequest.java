package com.example.videoservice.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

/** Tiến độ xem do trình phát gửi lên: số giây thật đã xem. */
public record ProgressRequest(@NotNull @PositiveOrZero Double watchedSeconds) {
}
