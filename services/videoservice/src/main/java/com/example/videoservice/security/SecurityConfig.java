package com.example.videoservice.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Phân quyền dựa hoàn toàn vào JWT.
 * API xem video và bình luận để công khai như cũ. Playlist, báo cáo, thích và ghi tiến độ cần đăng nhập.
 * /api/v1/admin/** cần role ADMIN.
 */
@Configuration
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtUtil jwtUtil;
    private final RestAuthHandlers restAuthHandlers;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(c -> c.configurationSource(corsConfigurationSource()))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(restAuthHandlers)
                        .accessDeniedHandler(restAuthHandlers))
                .authorizeHttpRequests(a -> a
                        // Worker gọi nội bộ, không có JWT
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/videos/*/transcode-result").permitAll()
                        // Upload cần biết người đăng (uploader_id)
                        .requestMatchers(HttpMethod.POST, "/api/v1/videos/upload").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/v1/videos/publish").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/videos/*/retry-transcode").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/videos/sync-views").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/videos/*").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/comments/upload").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/comments/*").authenticated()
                        // Thích / ghi tiến độ xem cần biết user
                        .requestMatchers(HttpMethod.POST, "/api/v1/videos/*/like", "/api/v1/videos/*/progress", "/api/v1/videos/*/violations").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/videos/*/playlists").authenticated()
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/v1/me", "/api/v1/me/**",
                                "/api/v1/playlists/**",
                                "/api/v1/violations/**").authenticated()
                        // /api/v1/recommendations: JWT tùy chọn (khách nhận video phổ biến)
                        .anyRequest().permitAll())
                .addFilterBefore(new JwtAuthFilter(jwtUtil), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    /** Bean rỗng để Spring Boot khỏi tạo mật khẩu mặc định. */
    @Bean
    public UserDetailsService userDetailsService() {
        return new InMemoryUserDetailsManager();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("http://localhost:5173", "http://localhost:3000"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
