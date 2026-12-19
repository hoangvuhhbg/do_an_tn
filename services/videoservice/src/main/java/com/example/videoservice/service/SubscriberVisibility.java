package com.example.videoservice.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;

/**
 * MỘT chỗ duy nhất quyết định video nào người đăng ký kênh được thấy (quyết định F5):
 * thông báo NEW_VIDEO, mục "Từ các kênh bạn đăng ký" và trang kênh (mục I) đều dùng điều kiện này.
 * Hiện Video chưa có chế độ hiển thị (A10) nên điều kiện chỉ là COMPLETED.
 * Khi thêm cột hiển thị: sửa cả isVisible() lẫn SQL bên dưới (thêm "AND v.visibility = 'PUBLIC'").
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
