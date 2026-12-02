package com.example.videoservice.recommendation.repository;

import com.example.videoservice.recommendation.entity.Like;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/** LikeDAO trong thiết kế. */
public interface LikeRepository extends JpaRepository<Like, Long> {
    Optional<Like> findByUser_IdAndVideo_Id(Long userId, String videoId);

    boolean existsByUser_IdAndVideo_Id(Long userId, String videoId);

    long countByVideo_Id(String videoId);
}
