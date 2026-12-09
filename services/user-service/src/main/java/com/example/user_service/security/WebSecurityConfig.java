package com.example.user_service.security;

import com.example.user_service.service.CustomUserDetailsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class WebSecurityConfig {
    @Autowired
    CustomUserDetailsService userDetailsService;

    @Autowired
    private AuthEntryPointJwt unauthorizedHandler;

    @Bean
    public AuthTokenFilter authTokenFilter() {
        return new AuthTokenFilter();
    }

    @Bean
    public AuthenticationManager authenticationManagerBean(AuthenticationConfiguration authenticationConfiguration) throws Exception {
        return authenticationConfiguration.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(AbstractHttpConfigurer::disable)
                .exceptionHandling(e->
                        e.authenticationEntryPoint(unauthorizedHandler))
                .sessionManagement(s->
                        s.sessionCreationPolicy(
                                org.springframework.security.config.http.SessionCreationPolicy.STATELESS
                        )
                )
                .authorizeHttpRequests(a->
                        a.requestMatchers("/api/v1/auth/**")
                                .permitAll()
                                // Trang lỗi của Spring: phải mở, nếu không mọi lỗi 400/404 của API cần JWT bị đổi thành 401
                                .requestMatchers("/error")
                                .permitAll()
                                // API nội bộ: videoservice gọi thẳng 8081 không có JWT; gateway chặn (403)
                                .requestMatchers("/api/v1/internal/**")
                                .permitAll()
                                // Thông tin kênh: JWT tùy chọn (AuthTokenFilter vẫn gắn user nếu có token)
                                .requestMatchers(HttpMethod.GET, "/api/v1/channels/*")
                                .permitAll()
                                .anyRequest()
                                .authenticated()
                );
        http.addFilterBefore(authTokenFilter(), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
