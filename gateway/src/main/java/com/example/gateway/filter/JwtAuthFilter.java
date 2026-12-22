package com.example.gateway.filter;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.PathContainer;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPatternParser;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Kiểm tra JWT trước khi chuyển tiếp. Gateway chạy trên WebFlux nên dùng GlobalFilter.
 *
 * Quy tắc giống cấu hình Spring Security của hai service, xét từ trên xuống, khớp đầu tiên thì dùng:
 *   DENY      API nội bộ, trả 403
 *   REQUIRED  cần JWT hợp lệ, không có thì 401
 *   ADMIN     cần thêm role ADMIN, sai role thì 403
 *   PUBLIC    không chặn, kể cả token hết hạn
 * Không khớp quy tắc nào thì coi như PUBLIC. Header Authorization giữ nguyên, service vẫn tự kiểm tra lại.
 */
@Component
@Slf4j
public class JwtAuthFilter implements GlobalFilter, Ordered {

    enum Access { DENY, PUBLIC, REQUIRED, ADMIN }

    /** Một quy tắc: method (null = mọi method) + các mẫu đường dẫn. */
    record Rule(HttpMethod method, List<PathPattern> patterns, Access access) {
        boolean matches(HttpMethod m, PathContainer path) {
            return (method == null || method.equals(m)) && patterns.stream().anyMatch(p -> p.matches(path));
        }
    }

    private static final List<Rule> RULES = List.of(
            // worker gọi thẳng videoservice, không mở ra ngoài
            rule(HttpMethod.PATCH, Access.DENY, "/api/v1/videos/*/transcode-result"),
            // API nội bộ giữa videoservice và user-service
            rule(null, Access.DENY, "/api/v1/internal/**"),
            // user-service
            rule(null, Access.PUBLIC, "/api/v1/auth/**"),
            rule(null, Access.REQUIRED, "/api/v1/welcome"),
            rule(null, Access.REQUIRED, "/api/v1/subscriptions", "/api/v1/subscriptions/**"),
            // GET /api/v1/channels/{id} không cần JWT nên không có quy tắc
            // videoservice
            rule(HttpMethod.POST, Access.REQUIRED, "/api/v1/videos/upload"),
            rule(HttpMethod.PUT, Access.REQUIRED, "/api/v1/videos/publish"),
            rule(HttpMethod.POST, Access.REQUIRED, "/api/v1/videos/*/retry-transcode"),
            rule(HttpMethod.DELETE, Access.REQUIRED, "/api/v1/videos/*"),
            rule(HttpMethod.POST, Access.REQUIRED, "/api/v1/comments/upload"),
            rule(HttpMethod.POST, Access.REQUIRED,
                    "/api/v1/videos/*/like", "/api/v1/videos/*/progress", "/api/v1/videos/*/violations"),
            rule(HttpMethod.GET, Access.REQUIRED, "/api/v1/videos/*/playlists"),
            rule(null, Access.ADMIN, "/api/v1/admin/**"),
            rule(null, Access.REQUIRED,
                    "/api/v1/me", "/api/v1/me/**", "/api/v1/playlists/**", "/api/v1/violations/**"),
            rule(HttpMethod.DELETE, Access.REQUIRED, "/api/v1/comments/*")
            // còn lại (gợi ý, xem video, video phổ biến...) là PUBLIC
    );

    private static Rule rule(HttpMethod method, Access access, String... paths) {
        List<PathPattern> patterns = java.util.Arrays.stream(paths)
                .map(PathPatternParser.defaultInstance::parse)
                .toList();
        return new Rule(method, patterns, access);
    }

    private final SecretKey secretKey;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public JwtAuthFilter(@Value("${jwt.secret}") String jwtSecret) {
        this.secretKey = Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        PathContainer path = request.getPath().pathWithinApplication();
        Access access = RULES.stream()
                .filter(r -> r.matches(request.getMethod(), path))
                .map(Rule::access)
                .findFirst()
                .orElse(Access.PUBLIC);

        switch (access) {
            case PUBLIC:
                return chain.filter(exchange);
            case DENY:
                return reject(exchange, HttpStatus.FORBIDDEN, "Internal API, not exposed through the gateway");
            default:
                Optional<Claims> claims = parseToken(request);
                if (claims.isEmpty()) {
                    return reject(exchange, HttpStatus.UNAUTHORIZED, "Sign-in required (missing or invalid JWT)");
                }
                if (access == Access.ADMIN && !"ADMIN".equals(claims.get().get("role", String.class))) {
                    return reject(exchange, HttpStatus.FORBIDDEN, "Access denied");
                }
                return chain.filter(exchange);
        }
    }

    /** Token hợp lệ và có đủ userId, role thì trả claims, không thì rỗng. */
    private Optional<Claims> parseToken(ServerHttpRequest request) {
        String header = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            return Optional.empty();
        }
        try {
            Claims claims = Jwts.parser().verifyWith(secretKey).build()
                    .parseSignedClaims(header.substring("Bearer ".length()))
                    .getPayload();
            if (claims.get("userId") == null || claims.get("role") == null) {
                return Optional.empty();
            }
            return Optional.of(claims);
        } catch (Exception e) {
            log.debug("JWT không hợp lệ: {}", e.getMessage());
            return Optional.empty();
        }
    }

    /** Trả lỗi JSON cùng định dạng với RestAuthHandlers của videoservice. */
    private Mono<Void> reject(ServerWebExchange exchange, HttpStatus status, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", status.value());
        body.put("error", status == HttpStatus.UNAUTHORIZED ? "Unauthorized" : "Forbidden");
        body.put("message", message);
        body.put("path", exchange.getRequest().getPath().value());
        byte[] bytes;
        try {
            bytes = objectMapper.writeValueAsBytes(body);
        } catch (JsonProcessingException e) {
            bytes = new byte[0];
        }
        DataBuffer buffer = response.bufferFactory().wrap(bytes);
        return response.writeWith(Mono.just(buffer));
    }

    /** Chạy sớm, trước các filter chuyển tiếp của gateway. */
    @Override
    public int getOrder() {
        return -1;
    }
}
