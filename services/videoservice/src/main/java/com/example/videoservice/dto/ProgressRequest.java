package com.example.videoservice.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

/** Tiến độ xem do trình phát gửi lên: số giây xem thêm từ lần gửi trước và vị trí hiện tại trên thanh phát. */
public record ProgressRequest(
        @NotNull @PositiveOrZero Double watchedSeconds,
        @PositiveOrZero Double positionSeconds
) {
}
