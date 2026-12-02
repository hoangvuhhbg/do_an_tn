package com.example.videoservice.repository;

import com.example.videoservice.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/** Chỉ đọc bảng users (do user-service quản lý). */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {
}
