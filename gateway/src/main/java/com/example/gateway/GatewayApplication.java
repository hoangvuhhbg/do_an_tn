package com.example.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * API Gateway (cổng 8080): điểm vào duy nhất của client.
 * Kiểm tra JWT (filter/JwtAuthFilter) rồi chuyển tiếp tới user-service / videoservice
 * theo bảng định tuyến trong application.yaml.
 */
@SpringBootApplication
public class GatewayApplication {
    public static void main(String[] args) {
        SpringApplication.run(GatewayApplication.class, args);
    }
}
