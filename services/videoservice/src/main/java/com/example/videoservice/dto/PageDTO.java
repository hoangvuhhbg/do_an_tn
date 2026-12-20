package com.example.videoservice.dto;

import java.util.List;

/** Một trang kết quả, hasMore cho biết còn trang sau. */
public record PageDTO<T>(List<T> items, boolean hasMore) {
}
