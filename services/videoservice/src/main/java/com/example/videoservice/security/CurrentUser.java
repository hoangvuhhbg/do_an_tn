package com.example.videoservice.security;

import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

/** Tiện ích lấy người dùng hiện tại trong Service/Controller. */
public final class CurrentUser {
    private CurrentUser() {}

    /** Người dùng đã đăng nhập, hoặc Optional.empty() nếu request không có JWT hợp lệ. */
    public static Optional<AuthUser> get() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser user) {
            return Optional.of(user);
        }
        return Optional.empty();
    }

    /** Dùng ở API bắt buộc đăng nhập. */
    public static AuthUser require() {
        return get().orElseThrow(() -> new AuthenticationCredentialsNotFoundException("Chưa đăng nhập"));
    }

    public static Long requireId() {
        return require().userId();
    }
}
