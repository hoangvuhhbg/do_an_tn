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

    @Column(nullable = false, unique = true, updatable = false)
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
