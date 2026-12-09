package com.example.videoservice.repository;

import com.example.videoservice.entity.Video;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public interface VideoRepository extends JpaRepository<Video, String> {
    Optional<Video> findById(String videoId);

    /**
     * Kết quả transcode: CHỈ ghi status, objectKey, durationSeconds (null = giữ giá trị cũ) và updatedAt.
     * Không save() cả entity, vì entity đọc ra có thể đã cũ (vd. đọc trước khi publish commit) và save()
     * sẽ ghi đè title/description/genre bằng giá trị cũ. Trả về số dòng cập nhật (0 = không có video).
     */
    @Modifying
    @Query("UPDATE Video v SET v.status = :status, "
            + "v.objectKey = COALESCE(:objectKey, v.objectKey), "
            + "v.durationSeconds = COALESCE(:durationSeconds, v.durationSeconds), "
            + "v.updatedAt = :now WHERE v.id = :id")
    int updateTranscodeResult(@Param("id") String id,
                              @Param("status") String status,
                              @Param("objectKey") String objectKey,
                              @Param("durationSeconds") Integer durationSeconds,
                              @Param("now") LocalDateTime now);
}
