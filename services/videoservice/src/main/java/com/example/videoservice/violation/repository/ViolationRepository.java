package com.example.videoservice.violation.repository;

import com.example.videoservice.violation.entity.Violation;
import com.example.videoservice.violation.entity.ViolationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** ViolationDAO trong thiết kế. */
public interface ViolationRepository extends JpaRepository<Violation, Long> {

    boolean existsByUser_IdAndVideo_IdAndStatus(Long userId, String videoId, ViolationStatus status);

    List<Violation> findByVideo_IdAndStatus(String videoId, ViolationStatus status);

    /** getReportList: :status null = tất cả; mới nhất trước. */
    @Query("""
            SELECT v FROM Violation v JOIN FETCH v.user JOIN FETCH v.video
            WHERE (:status IS NULL OR v.status = :status)
            ORDER BY v.createdAt DESC, v.id DESC
            """)
    List<Violation> findReports(@Param("status") ViolationStatus status);
}
