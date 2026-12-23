package com.example.videoservice.repository;

import com.example.videoservice.entity.Violation;
import com.example.videoservice.entity.ViolationReason;
import com.example.videoservice.entity.ViolationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** ViolationDAO trong thiết kế. */
public interface ViolationRepository extends JpaRepository<Violation, Long> {

    boolean existsByUser_IdAndVideo_IdAndStatus(Long userId, String videoId, ViolationStatus status);

    boolean existsByUser_IdAndVideo_IdAndReasonAndStatus(Long userId, String videoId, ViolationReason reason,
                                                         ViolationStatus status);

    long countByUser_IdAndStatus(Long userId, ViolationStatus status);

    boolean existsByVideo_IdAndStatus(String videoId, ViolationStatus status);

    List<Violation> findByVideo_IdAndStatus(String videoId, ViolationStatus status);

    /** status, reporterId null thì không lọc. Mới nhất trước. */
    @Query("""
            SELECT v FROM Violation v JOIN FETCH v.user JOIN FETCH v.video
            WHERE (:status IS NULL OR v.status = :status)
              AND (:reporterId IS NULL OR v.user.id = :reporterId)
            ORDER BY v.createdAt DESC, v.id DESC
            """)
    List<Violation> findReports(@Param("status") ViolationStatus status, @Param("reporterId") Long reporterId);
}
