package com.example.videoservice.service;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Component;

/**
 * Khóa của PostgreSQL để các request giống nhau đến cùng lúc phải chạy lần lượt (kiểm tra rồi mới ghi).
 * Gọi ở đầu transaction, trước khi đọc dữ liệu; khóa tự nhả khi transaction kết thúc.
 */
@Component
@RequiredArgsConstructor
public class InteractionLock {

    private final JdbcTemplate jdbc;

    /** Ví dụ lock("like", userId, videoId): chỉ chặn request cùng loại, cùng user, cùng video. */
    public void lock(String action, Long ownerId, String videoId) {
        jdbc.query("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))",
                (RowCallbackHandler) rs -> { }, action + ":" + ownerId + ":" + videoId);
    }
}
