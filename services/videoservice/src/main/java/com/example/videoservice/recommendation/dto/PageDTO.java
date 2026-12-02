package com.example.videoservice.recommendation.dto;

import java.util.List;

/** Một trang kết quả; hasMore = còn trang sau (frontend hiện nút "Xem thêm"). */
public record PageDTO<T>(List<T> items, boolean hasMore) {
}
