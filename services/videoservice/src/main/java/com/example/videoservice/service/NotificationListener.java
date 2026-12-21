package com.example.videoservice.service;

import com.example.videoservice.event.VideoCompletedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Gửi thông báo khi video transcode xong. Nghe cùng sự kiện với EmbeddingListener,
 * cũng chạy sau commit và ở luồng riêng.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class NotificationListener {

    private final NotificationService notificationService;

    @Async
    @TransactionalEventListener(fallbackExecution = true)
    public void onVideoCompleted(VideoCompletedEvent event) {
        try {
            notificationService.notifyVideoCompleted(event.videoId());
        } catch (Exception e) {
            log.error("Tạo thông báo cho video {} lỗi: {}", event.videoId(), e.getMessage(), e);
        }
    }
}
