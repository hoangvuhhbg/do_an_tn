package com.example.videoservice.security;

/** Người đang đăng nhập, lấy từ JWT nên không phải truy vấn DB. */
public record AuthUser(Long userId, String username, String role) {
    public boolean isAdmin() {
        return "ADMIN".equals(role);
    }
}
