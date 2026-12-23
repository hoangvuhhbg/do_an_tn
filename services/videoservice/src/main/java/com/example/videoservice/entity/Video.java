package com.example.videoservice.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
// Chỉ UPDATE cột thực sự đổi, để save() (khóa, xóa, xuất bản) không ghi đè view_count bằng số cũ
@DynamicUpdate
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Video {
    @Id
    @Column(nullable = false, unique = true, updatable = false)
    private String id;

    /**
     * Key của file trên MinIO: lúc upload là "{id}.mp4", transcode xong đổi thành "{id}/master.m3u8".
     * Không unique vì các video mẫu dùng chung một file.
     */
    @Column(nullable = false)
    private String objectKey;

    @Column(nullable = false)
    private String title;

    /** Giá trị của enum VideoStatus (DRAFT/PROCESSING/COMPLETED/FAILED/BLOCKED). */
    @Column(nullable = false)
    private String status;

    /** Người đăng. Cho phép null vì dữ liệu cũ không có. */
    @ManyToOne
    @JoinColumn(name = "uploader_id")
    private User uploader;

    // Các cột theo thiết kế, cho phép null để không ảnh hưởng luồng upload.

    /** Mô tả. Với dữ liệu MovieLens là overview của TMDb (dài hơn 255 ký tự nên dùng text). */
    @Column(columnDefinition = "text")
    private String description;

    /** Thể loại, nhiều thể loại cách nhau bởi dấu phẩy, ví dụ "Action, Adventure". */
    private String genre;

    private Integer durationSeconds;

    /**
     * Tổng lượt xem để hiển thị, tính cả khách (ViewCountService cộng dồn từ Redis).
     * Gợi ý và video phổ biến dùng WatchHistory, không dùng cột này.
     */
    @Column(nullable = false, columnDefinition = "bigint default 0")
    private long viewCount = 0L;

    private String thumbnailUrl;

    /** Lý do lỗi khi chuyển mã thất bại (FAILED). */
    @Column(columnDefinition = "text")
    private String failReason;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    /**
     * Vector 384 chiều (all-MiniLM-L6-v2) dùng cho gợi ý và tìm kiếm.
     * Phía Python ghi và đọc, Java không ghi và không trả ra JSON.
     */
    @JsonIgnore
    @Column(columnDefinition = "vector(384)", insertable = false, updatable = false)
    private String embedding;
}
