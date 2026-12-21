package com.example.videoservice.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;

/**
 * Điều kiện để người đăng ký thấy một video, dùng cho thông báo, mục kênh đã đăng ký và trang kênh.
 * Hiện chỉ cần COMPLETED. Nếu sau này có chế độ hiển thị thì sửa cả isVisible() lẫn SQL bên dưới.
 */
public final class SubscriberVisibility {

    /** Điều kiện SQL trên bảng video (bí danh v), ghép vào các @Query native. */
    public static final String SQL = "v.status = 'COMPLETED'";

    private SubscriberVisibility() {
    }

    public static boolean isVisible(Video video) {
        return VideoStatus.COMPLETED.name().equals(video.getStatus());
    }
}
