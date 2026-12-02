package com.example.videoservice.entity;

import jakarta.persistence.*;
import lombok.*;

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
}
