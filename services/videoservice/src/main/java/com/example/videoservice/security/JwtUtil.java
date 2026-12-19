package com.example.videoservice.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;

/**
 * Chỉ KIỂM TRA và ĐỌC JWT do user-service ký (cùng secret). videoservice không tự cấp token.
 * Token chứa: subject = username, claim "userId", claim "role".
 */
@Component
public class JwtUtil {
    @Value("${jwt.secret}")
    private String jwtSecret;

    private SecretKey secretKey;

    @PostConstruct
    public void init() {
        this.secretKey = Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
    }

    /** Ném exception nếu token sai chữ ký / hết hạn / sai định dạng. */
    public AuthUser parse(String token) {
        Claims claims = Jwts.parser().verifyWith(secretKey).build()
                .parseSignedClaims(token)
                .getPayload();
        Number userId = claims.get("userId", Number.class);
        String role = claims.get("role", String.class);
        if (userId == null || role == null) {
            throw new IllegalArgumentException("JWT is missing userId or role");
        }
        return new AuthUser(userId.longValue(), claims.getSubject(), role);
    }
}
