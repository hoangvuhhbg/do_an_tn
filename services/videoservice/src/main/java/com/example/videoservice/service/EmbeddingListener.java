package com.example.videoservice.service;

import com.example.videoservice.event.VideoCompletedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Video transcode xong thì gọi FastAPI tạo embedding, lỗi chỉ ghi log.
 * Chạy sau khi commit để FastAPI đọc được dữ liệu mới, và chạy @Async để worker không phải chờ.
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
