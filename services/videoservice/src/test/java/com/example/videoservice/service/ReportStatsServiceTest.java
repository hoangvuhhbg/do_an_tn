package com.example.videoservice.service;

import com.example.videoservice.config.ReportRules;
import com.example.videoservice.dto.ReporterDTO;
import com.example.videoservice.repository.ReportStatsRepository.ReporterCount;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

/** Khóa quyền báo cáo và xếp hạng người báo cáo sai (quyết định C9). */
class ReportStatsServiceTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 23, 10, 0);
    private final ReportStatsService service = new ReportStatsService(null, new ReportRules());

    private static List<LocalDateTime> daysAgo(int... days) {
        return IntStream.of(days).mapToObj(NOW::minusDays).toList();
    }

    @Test
    void khoaKhiDu2LanTrong30Ngay_tinhTuLanThuHai() {
        assertNull(service.suspendedUntil(daysAgo(1), NOW));
        assertEquals(NOW.plusDays(6), service.suspendedUntil(daysAgo(1, 20), NOW));
        assertNull(service.suspendedUntil(daysAgo(1, 32), NOW), "lần cũ đã quá 30 ngày");
    }

    @Test
    void hetKhoaSau7Ngay_biDanhDauTiepThiKhoaLai() {
        assertNull(service.suspendedUntil(daysAgo(7, 8), NOW));
        assertEquals(NOW.plusDays(7), service.suspendedUntil(daysAgo(0, 8, 9), NOW));
    }

    @Test
    void lenhKhoaKhongNganLaiKhiLanCuHetHan() {
        // lần thứ hai cách đây 5 ngày, lần đầu nay đã quá 30 ngày nhưng vẫn khóa đủ 7 ngày
        assertEquals(NOW.plusDays(2), service.suspendedUntil(daysAgo(5, 32), NOW));
    }

    @Test
    void xepHang_theoSoLanSai_boNguoiPhanLonBaoDungVaNguoiItDuLieu() {
        List<ReporterDTO> r = service.rank(List.of(
                new ReporterCount(1L, "a", 40, 10, 0),   // 20% sai
                new ReporterCount(2L, "b", 1, 9, 0),
                new ReporterCount(3L, "c", 1, 5, 0),
                new ReporterCount(4L, "d", 0, 1, 0),     // mới 1 lần
                new ReporterCount(5L, "e", 3, 5, 2)),    // bằng c nhưng có lạm dụng
                Map.of(5L, daysAgo(1, 2, 35)), NOW);

        assertEquals(List.of("b", "e", "c"),
                r.stream().filter(x -> x.rank() != null).map(ReporterDTO::username).toList());
        assertEquals(List.of(1, 2, 3), r.stream().map(ReporterDTO::rank).limit(3).toList());
        assertEquals(90, r.get(0).wrongPercent());
        assertEquals(2, r.get(1).abuseMarks(), "chỉ đếm lần đánh dấu trong 30 ngày");
    }
}
