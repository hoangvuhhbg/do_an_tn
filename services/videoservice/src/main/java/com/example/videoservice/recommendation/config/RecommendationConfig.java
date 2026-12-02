package com.example.videoservice.recommendation.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/** Bật @Async để gọi FastAPI tạo embedding ở luồng riêng, không làm chậm request của worker. */
@Configuration
@EnableAsync
public class RecommendationConfig {
}
