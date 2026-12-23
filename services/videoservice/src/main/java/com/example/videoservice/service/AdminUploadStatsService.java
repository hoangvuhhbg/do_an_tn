package com.example.videoservice.service;

import com.example.videoservice.dto.FailedUploadDTO;
import com.example.videoservice.dto.UploadStatsDTO;
import com.example.videoservice.dto.UploadStatsDTO.DailyUploadStat;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Thống kê upload và danh sách video chuyển mã lỗi dành cho Admin. */
@Service
@RequiredArgsConstructor
public class AdminUploadStatsService {

    private final JdbcTemplate jdbcTemplate;

    public UploadStatsDTO getStats(int days) {
        int safeDays = Math.min(Math.max(days, 1), 90);

        Map<String, Long> byStatus = new HashMap<>();
        jdbcTemplate.query("SELECT status, count(*) AS cnt FROM video GROUP BY status", rs -> {
            byStatus.put(rs.getString("status"), rs.getLong("cnt"));
        });

        long completed = byStatus.getOrDefault("COMPLETED", 0L);
        long failed = byStatus.getOrDefault("FAILED", 0L);
        long processing = byStatus.getOrDefault("PROCESSING", 0L);
        long draft = byStatus.getOrDefault("DRAFT", 0L);
        long blocked = byStatus.getOrDefault("BLOCKED", 0L);
        long deleted = byStatus.getOrDefault("DELETED", 0L);
        long total = completed + failed + processing + draft + blocked + deleted;

        long finished = completed + failed;
        double successRate = finished == 0 ? 0.0 : Math.round((completed * 1000.0) / finished) / 10.0;
        double failureRate = finished == 0 ? 0.0 : Math.round((failed * 1000.0) / finished) / 10.0;

        LocalDate today = LocalDate.now();
        LocalDate startDate = today.minusDays(safeDays - 1L);
        Timestamp since = Timestamp.valueOf(startDate.atStartOfDay());

        Map<String, DailyUploadStat> dailyMap = new HashMap<>();
        jdbcTemplate.query("""
                SELECT CAST(created_at AS date) AS d,
                       count(*) AS total,
                       count(*) FILTER (WHERE status = 'COMPLETED') AS completed,
                       count(*) FILTER (WHERE status = 'FAILED') AS failed
                FROM video
                WHERE created_at >= ?
                GROUP BY CAST(created_at AS date)
                ORDER BY d
                """,
                rs -> {
                    String dateStr = rs.getDate("d").toLocalDate().toString();
                    dailyMap.put(dateStr, new DailyUploadStat(
                            dateStr,
                            rs.getLong("total"),
                            rs.getLong("completed"),
                            rs.getLong("failed")
                    ));
                },
                since);

        List<DailyUploadStat> daily = new ArrayList<>(safeDays);
        for (int i = 0; i < safeDays; i++) {
            String key = startDate.plusDays(i).toString();
            daily.add(dailyMap.getOrDefault(key, new DailyUploadStat(key, 0, 0, 0)));
        }

        return new UploadStatsDTO(
                total, completed, failed, processing, draft, blocked, deleted,
                successRate, failureRate, daily
        );
    }

    public List<FailedUploadDTO> listFailedUploads(int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        return jdbcTemplate.query("""
                SELECT v.id, v.title, v.uploader_id, u.username, u.display_name,
                       v.fail_reason, v.created_at, v.updated_at
                FROM video v
                LEFT JOIN users u ON u.id = v.uploader_id
                WHERE v.status = 'FAILED'
                ORDER BY COALESCE(v.updated_at, v.created_at) DESC
                LIMIT ?
                """,
                (rs, rowNum) -> {
                    Timestamp created = rs.getTimestamp("created_at");
                    Timestamp updated = rs.getTimestamp("updated_at");
                    long uploaderRaw = rs.getLong("uploader_id");
                    Long uploaderId = rs.wasNull() ? null : uploaderRaw;
                    return new FailedUploadDTO(
                            rs.getString("id"),
                            rs.getString("title"),
                            uploaderId,
                            rs.getString("username"),
                            rs.getString("display_name"),
                            rs.getString("fail_reason"),
                            created != null ? created.toLocalDateTime() : null,
                            updated != null ? updated.toLocalDateTime() : null
                    );
                },
                safeLimit);
    }
}
