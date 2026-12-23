package com.example.videoservice.repository;

import com.example.videoservice.dto.ReportDashboardDTO.Day;
import com.example.videoservice.dto.ReportDashboardDTO.Outcome;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Các câu thống kê trên bảng violation (chỉ đọc). Dùng SQL vì JPQL không có FILTER. */
@Repository
@RequiredArgsConstructor
public class ReportStatsRepository {

    private static final String OUTCOMES = """
            count(*) FILTER (WHERE v.status = 'RESOLVED') AS upheld,
            count(*) FILTER (WHERE v.status = 'REJECTED') AS rejected,
            count(*) FILTER (WHERE v.status = 'PENDING') AS pending
            """;
    private static final RowMapper<Outcome> OUTCOME = (rs, i) -> new Outcome(rs.getString("key"),
            rs.getString("label"), rs.getInt("upheld"), rs.getInt("rejected"), rs.getInt("pending"));

    private final JdbcTemplate jdbc;

    public record ReporterCount(Long userId, String username, int upheld, int rejected, int abusive) {
    }

    public record AbuseMark(Long userId, LocalDateTime at) {
    }

    public record ChannelTarget(Long userId, Long channelId, int videos) {
    }

    public record VideoReason(String videoId, String status, String reason, int count) {
    }

    public record Handled(int total, int rejected, Double avgHours) {
    }

    /** Kết quả các báo cáo đã xử lý từ since, theo người báo cáo. */
    public List<ReporterCount> reporterCounts(LocalDateTime since) {
        return jdbc.query("""
                SELECT u.id, u.username,
                       count(*) FILTER (WHERE v.status = 'RESOLVED') AS upheld,
                       count(*) FILTER (WHERE v.status = 'REJECTED') AS rejected,
                       count(*) FILTER (WHERE v.abusive) AS abusive
                FROM violation v JOIN users u ON u.id = v.user_id
                WHERE v.status <> 'PENDING' AND v.resolved_at >= ?
                GROUP BY u.id, u.username
                """, (rs, i) -> new ReporterCount(rs.getLong("id"), rs.getString("username"),
                rs.getInt("upheld"), rs.getInt("rejected"), rs.getInt("abusive")), since);
    }

    /** Các lần bị đánh dấu lạm dụng từ since. userId null thì lấy mọi người. */
    public List<AbuseMark> abuseMarks(Long userId, LocalDateTime since) {
        return jdbc.query("""
                SELECT user_id, resolved_at FROM violation
                WHERE abusive AND resolved_at >= ? AND (CAST(? AS bigint) IS NULL OR user_id = ?)
                """, (rs, i) -> new AbuseMark(rs.getLong(1), rs.getObject(2, LocalDateTime.class)),
                since, userId, userId);
    }

    /** Người báo cáo từ minVideos video khác nhau của cùng một kênh kể từ since. */
    public List<ChannelTarget> channelTargets(LocalDateTime since, int minVideos) {
        return jdbc.query("""
                SELECT v.user_id, vi.uploader_id, count(DISTINCT v.video_id)
                FROM violation v JOIN video vi ON vi.id = v.video_id
                WHERE v.created_at >= ? AND vi.uploader_id IS NOT NULL
                GROUP BY v.user_id, vi.uploader_id
                HAVING count(DISTINCT v.video_id) >= ?
                """, (rs, i) -> new ChannelTarget(rs.getLong(1), rs.getLong(2), rs.getInt(3)), since, minVideos);
    }

    /** Số báo cáo đang chờ và đã bị bác bỏ của từng video, theo lý do. */
    public List<VideoReason> videoReasons() {
        return jdbc.query("""
                SELECT video_id, status, reason, count(*) FROM violation
                WHERE status IN ('PENDING', 'REJECTED')
                GROUP BY video_id, status, reason ORDER BY reason
                """, (rs, i) -> new VideoReason(rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4)));
    }

    public int pendingCount() {
        return jdbc.queryForObject("SELECT count(*) FROM violation WHERE status = 'PENDING'", Integer.class);
    }

    public Handled handled(LocalDateTime since) {
        return jdbc.queryForObject("""
                SELECT count(*), count(*) FILTER (WHERE status = 'REJECTED'),
                       CAST(avg(extract(epoch FROM resolved_at - created_at)) / 3600 AS double precision)
                FROM violation WHERE status <> 'PENDING' AND resolved_at >= ?
                """, (rs, i) -> new Handled(rs.getInt(1), rs.getInt(2), rs.getObject(3, Double.class)), since);
    }

    /** Số báo cáo gửi mỗi ngày; ngày không có báo cáo thì không có dòng. */
    public List<Day> daily(LocalDateTime since) {
        return jdbc.query("""
                SELECT CAST(created_at AS date) AS d, count(*) FROM violation
                WHERE created_at >= ? GROUP BY d ORDER BY d
                """, (rs, i) -> new Day(rs.getObject(1, LocalDate.class), rs.getInt(2)), since);
    }

    /** label tạm là mã lý do, service đổi sang tên hiển thị. */
    public List<Outcome> byReason(LocalDateTime since) {
        return jdbc.query("SELECT v.reason AS key, v.reason AS label, " + OUTCOMES
                + " FROM violation v WHERE v.created_at >= ? GROUP BY v.reason", OUTCOME, since);
    }

    /** Các kênh bị báo cáo nhiều nhất. */
    public List<Outcome> byChannel(LocalDateTime since, int limit) {
        return jdbc.query("SELECT CAST(u.id AS text) AS key, coalesce(nullif(u.display_name, ''), u.username) AS label, "
                + OUTCOMES + """
                FROM violation v JOIN video vi ON vi.id = v.video_id JOIN users u ON u.id = vi.uploader_id
                WHERE v.created_at >= ? GROUP BY u.id, u.display_name, u.username
                ORDER BY count(*) DESC, u.id LIMIT ?
                """, OUTCOME, since, limit);
    }
}
