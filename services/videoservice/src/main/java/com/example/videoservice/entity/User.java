package com.example.videoservice.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

/**
 * Ánh xạ CHỈ ĐỌC tới bảng users (do user-service quản lý, dùng chung DB).
 * Dùng để Video.uploader, Playlist.user, Violation... tham chiếu khóa ngoại tới users.id.
 * Cố ý không ánh xạ cột password để không bao giờ lộ ra JSON.
 */
@Entity
@Immutable
@Table(name = "users")
@Getter
@NoArgsConstructor
public class User {
    @Id
    private Long id;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(nullable = false, length = 20)
    private String role;

    /** Tên hiển thị (tên kênh); null thì giao diện dùng username. */
    @Column(name = "display_name")
    private String displayName;
}
