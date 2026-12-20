package com.example.videoservice.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Bật @Async để việc tạo embedding chạy ở luồng riêng. */
@Configuration
@EnableAsync
public class RecommendationConfig {
}
