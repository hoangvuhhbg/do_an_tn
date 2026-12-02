package com.example.videoservice.security;

/**
 * Người dùng đang đăng nhập, lấy hoàn toàn từ JWT (không truy vấn DB).
 * Là "principal" trong SecurityContext của Spring Security.
 */
public record AuthUser(Long userId, String username, String role) {
    public boolean isAdmin() {
        return "ADMIN".equals(role);
    }
}
