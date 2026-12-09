package com.example.videoservice.notification.controller;

import com.example.videoservice.notification.dto.NotificationDTO;
import com.example.videoservice.notification.service.NotificationService;
import com.example.videoservice.recommendation.dto.PageDTO;
import com.example.videoservice.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** Thông báo của người đang đăng nhập. Nằm dưới /api/v1/me/** nên đã bắt buộc JWT ở cả service lẫn gateway. */
@RestController
@RequestMapping("/api/v1/me/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public PageDTO<NotificationDTO> list(@RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "10") int size) {
        return notificationService.list(CurrentUser.requireId(), page, size);
    }

    /** Frontend gọi mỗi 30 giây để cập nhật số trên chuông. */
    @GetMapping("/unread-count")
    public Map<String, Long> unreadCount() {
        return Map.of("count", notificationService.unreadCount(CurrentUser.requireId()));
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable Long id) {
        notificationService.markRead(CurrentUser.requireId(), id);
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markAllRead() {
        notificationService.markAllRead(CurrentUser.requireId());
    }
}
