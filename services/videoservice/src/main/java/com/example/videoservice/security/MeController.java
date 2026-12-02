package com.example.videoservice.security;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Trả thông tin người dùng đọc từ JWT — dùng kiểm tra xác thực và cho frontend. */
@RestController
public class MeController {

    @GetMapping("/api/v1/me")
    public AuthUser me() {
        return CurrentUser.require();
    }
}
