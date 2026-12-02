package com.example.videoservice.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Video {
    @Id
    @Column(nullable = false, unique = true, updatable = false)
    private String id;

    /**
     * Key của file trên MinIO. Lúc upload là "{id}.mp4" (bucket raw), sau transcode worker ghi lại "{id}/playlist.m3u8"
     * (bucket hls) nên phải cập nhật được. Không unique: video mẫu MovieLens dùng chung một file HLS.
     */
    @Column(nullable = false)
    private String objectKey;

    @Column(nullable = false)
    private String title;

    /** Giá trị của enum VideoStatus (PENDING/PROCESSING/COMPLETED/FAILED/BLOCKED). */
    @Column(nullable = false)
    private String status;

    /** Người đăng (quyết định A7: cột uploader_id FK → users.id). Nullable cho dữ liệu cũ/dữ liệu mẫu. */
    @ManyToOne
    @JoinColumn(name = "uploader_id")
    private User uploader;

    // ---- Các cột theo lớp thực thể Video (Chương 3). Đều nullable để không ảnh hưởng luồng upload/transcode. ----

    /** Mô tả. Với dữ liệu MovieLens là overview của TMDb (dài hơn 255 ký tự nên dùng text). */
    @Column(columnDefinition = "text")
    private String description;

    /** Thể loại, nhiều thể loại cách nhau bởi dấu phẩy, ví dụ "Action, Adventure". */
    private String genre;

    private Integer durationSeconds;

    private String thumbnailUrl;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    /**
     * Vector 384 chiều (all-MiniLM-L6-v2) dùng cho gợi ý, kiểu pgvector vector(384).
     * Do script Python / Recommendation Service (FastAPI) ghi và đọc; Java không ghi (insertable/updatable = false)
     * và không trả ra JSON.
     */
    @JsonIgnore
    @Column(columnDefinition = "vector(384)", insertable = false, updatable = false)
    private String embedding;
}
