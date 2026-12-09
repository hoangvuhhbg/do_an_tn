package com.example.videoservice.notification.service;

import com.example.videoservice.recommendation.event.VideoCompletedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Nghe cùng sự kiện với EmbeddingListener (video chuyển COMPLETED), nên không phải sửa code xử lý transcode.
 * Chạy SAU khi transaction cập nhật video đã commit và ở luồng riêng (@Async): không làm chậm request của worker,
 * lỗi chỉ ghi log.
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
