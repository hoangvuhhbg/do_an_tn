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
     * Chỉ cập nhật status, objectKey, durationSeconds (null thì giữ cũ) và updatedAt.
     * Không dùng save() vì entity đọc trước lúc publish sẽ ghi đè title, description, genre bằng giá trị cũ.
     * Trả về số dòng cập nhật.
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

    @Modifying
    @Query("UPDATE Video v SET v.viewCount = v.viewCount + :delta WHERE v.id = :id")
    int incrementViewCount(@Param("id") String id, @Param("delta") long delta);
}
