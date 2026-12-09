package com.example.user_service.Entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
// "user" là từ khóa trong PostgreSQL nên đặt tên bảng là "users" (quyết định A3)
@Table(name = "users")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String username;

    @Column(nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role = Role.USER;

    /** Tên hiển thị (Member.displayName trong thiết kế), ví dụ tên kênh "Phim Kinh Điển". Không bắt buộc. */
    @Column(name = "display_name")
    private String displayName;
}
