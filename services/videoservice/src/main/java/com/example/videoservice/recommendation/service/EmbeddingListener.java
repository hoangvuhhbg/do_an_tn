package com.example.videoservice.recommendation.service;

import com.example.videoservice.recommendation.event.VideoCompletedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Video transcode xong (COMPLETED) → gọi FastAPI tạo embedding (quyết định D2). Lỗi chỉ ghi log.
 * Chạy SAU khi transaction cập nhật video đã commit (FastAPI đọc được dữ liệu mới, không phải chờ khóa dòng),
 * và ở luồng riêng (@Async) để không làm chậm request của worker.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class EmbeddingListener {

    private final RecommendationClient client;

    @Async
    @TransactionalEventListener(fallbackExecution = true)
    public void onVideoCompleted(VideoCompletedEvent event) {
        if (client.createEmbedding(event.videoId())) {
            log.info("Đã tạo embedding cho video {}", event.videoId());
        }
    }
}
