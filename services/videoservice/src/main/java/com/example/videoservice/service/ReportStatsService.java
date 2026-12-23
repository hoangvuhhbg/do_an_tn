package com.example.videoservice.service;

import com.example.videoservice.config.ReportRules;
import com.example.videoservice.dto.ReportAlertsDTO;
import com.example.videoservice.dto.ReportDashboardDTO;
import com.example.videoservice.dto.ReportDashboardDTO.Day;
import com.example.videoservice.dto.ReportDashboardDTO.Outcome;
import com.example.videoservice.dto.ReporterDTO;
import com.example.videoservice.entity.Violation;
import com.example.videoservice.entity.ViolationReason;
import com.example.videoservice.repository.ReportStatsRepository;
import com.example.videoservice.repository.ReportStatsRepository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Thống kê người báo cáo: khóa quyền báo cáo, xếp hạng báo cáo sai, cảnh báo và số liệu dashboard (quyết định C9).
 * Mọi thứ tính trực tiếp từ bảng violation, không lưu riêng.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportStatsService {

    static final int TOP = 5;
    static final int MAX_DAYS = 90;

    private final ReportStatsRepository repository;
    private final ReportRules rules;

    /** Thời điểm hết khóa quyền báo cáo, null nếu không bị khóa. */
    public LocalDateTime suspendedUntil(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        return suspendedUntil(times(repository.abuseMarks(userId, marksSince(now))), now);
    }

    /**
     * Mỗi lần đánh dấu mà trong windowDays ngày trước đó (tính cả nó) có đủ abuseLimit lần
     * thì khóa suspendDays ngày kể từ lần đó; lấy hạn muộn nhất.
     */
    LocalDateTime suspendedUntil(List<LocalDateTime> marks, LocalDateTime now) {
        return marks.stream()
                .filter(t -> marks.stream()
                        .filter(o -> !o.isAfter(t) && o.isAfter(t.minusDays(rules.getWindowDays())))
                        .count() >= rules.getAbuseLimit())
                .map(t -> t.plusDays(rules.getSuspendDays()))
                .filter(end -> end.isAfter(now))
                .max(Comparator.naturalOrder()).orElse(null);
    }

    /** Bảng xếp hạng người báo cáo sai nhiều nhất. */
    public List<ReporterDTO> ranking(int limit) {
        return reporters(rules.getWindowDays()).stream()
                .filter(r -> r.rank() != null).limit(Math.max(1, Math.min(limit, 100))).toList();
    }

    /** Người có báo cáo đã xử lý trong days ngày; người vào bảng xếp hạng đứng trước, theo thứ tự hạng. */
    private List<ReporterDTO> reporters(int days) {
        LocalDateTime now = LocalDateTime.now();
        Map<Long, List<LocalDateTime>> marks = repository.abuseMarks(null, marksSince(now)).stream()
                .collect(Collectors.groupingBy(AbuseMark::userId,
                        Collectors.mapping(AbuseMark::at, Collectors.toList())));
        return rank(repository.reporterCounts(now.minusDays(days)), marks, now);
    }

    List<ReporterDTO> rank(List<ReporterCount> counts, Map<Long, List<LocalDateTime>> marks, LocalDateTime now) {
        // Nhiều lần sai hơn đứng trước; bằng nhau thì xét số lần lạm dụng, rồi tỉ lệ sai (ít báo cáo đúng hơn)
        List<ReporterCount> sorted = counts.stream()
                .sorted(Comparator.comparing((ReporterCount c) -> !ranked(c))
                        .thenComparing(ReporterCount::rejected, Comparator.reverseOrder())
                        .thenComparing(ReporterCount::abusive, Comparator.reverseOrder())
                        .thenComparing(ReporterCount::upheld)
                        .thenComparing(ReporterCount::username))
                .toList();
        List<ReporterDTO> out = new ArrayList<>();
        for (ReporterCount c : sorted) {
            List<LocalDateTime> m = marks.getOrDefault(c.userId(), List.of());
            out.add(new ReporterDTO(c.userId(), c.username(), ranked(c) ? out.size() + 1 : null,
                    c.upheld(), c.rejected(), c.abusive(), percent(c.rejected(), c.upheld() + c.rejected()),
                    (int) m.stream().filter(t -> t.isAfter(now.minusDays(rules.getWindowDays()))).count(),
                    suspendedUntil(m, now)));
        }
        return out;
    }

    private boolean ranked(ReporterCount c) {
        return c.rejected() >= rules.getRankMinWrong()
                && c.rejected() * 100 >= rules.getRankMinWrongPercent() * (c.rejected() + c.upheld());
    }

    /** Cảnh báo cho từng báo cáo, theo id báo cáo. */
    public Map<Long, ReportAlertsDTO> alerts(List<Violation> reports) {
        if (reports.isEmpty()) return Map.of();
        LocalDateTime now = LocalDateTime.now();
        Map<Long, ReporterDTO> reporters = reporters(rules.getWindowDays()).stream()
                .collect(Collectors.toMap(ReporterDTO::id, Function.identity()));
        Map<List<Long>, Integer> targets = repository
                .channelTargets(now.minusDays(rules.getChannelAlertDays()), rules.getChannelAlertVideos()).stream()
                .collect(Collectors.toMap(t -> List.of(t.userId(), t.channelId()), ChannelTarget::videos));
        Map<String, Integer> pending = new HashMap<>();
        Map<String, Map<String, Integer>> rejected = new HashMap<>();
        for (VideoReason r : repository.videoReasons()) {
            if (r.status().equals("PENDING")) {
                pending.merge(r.videoId(), r.count(), Integer::sum);
            } else {
                rejected.computeIfAbsent(r.videoId(), k -> new LinkedHashMap<>())
                        .put(ViolationReason.valueOf(r.reason()).label(), r.count());
            }
        }

        Map<Long, ReportAlertsDTO> out = new HashMap<>();
        for (Violation v : reports) {
            Long userId = v.getUser().getId();
            String videoId = v.getVideo().getId();
            ReporterDTO reporter = reporters.getOrDefault(userId,
                    new ReporterDTO(userId, v.getUser().getUsername(), null, 0, 0, 0, 0, 0, null));
            Integer rank = reporter.rank();
            int channelVideos = v.getVideo().getUploader() == null ? 0
                    : targets.getOrDefault(List.of(userId, v.getVideo().getUploader().getId()), 0);
            out.put(v.getId(), new ReportAlertsDTO(reporter,
                    rank != null && rank <= rules.getRankTagTop() ? rank : null,
                    channelVideos, rules.getChannelAlertDays(),
                    pending.getOrDefault(videoId, 0), rejected.getOrDefault(videoId, Map.of()),
                    rules.getAbuseLimit(), rules.getSuspendDays()));
        }
        return out;
    }

    public ReportDashboardDTO dashboard(int daysParam) {
        int days = Math.max(1, Math.min(daysParam, MAX_DAYS));
        // Tính từ đầu ngày để cột đầu tiên của biểu đồ là một ngày trọn vẹn
        LocalDate first = LocalDate.now().minusDays(days - 1L);
        LocalDateTime since = first.atStartOfDay();
        Handled handled = repository.handled(since);

        Map<LocalDate, Integer> perDay = repository.daily(since).stream()
                .collect(Collectors.toMap(Day::date, Day::count));
        List<Day> daily = first.datesUntil(first.plusDays(days))
                .map(d -> new Day(d, perDay.getOrDefault(d, 0))).toList();

        Map<String, Outcome> byReason = repository.byReason(since).stream()
                .collect(Collectors.toMap(Outcome::key, Function.identity()));
        List<Outcome> reasons = Arrays.stream(ViolationReason.values()).map(r -> {
            Outcome o = byReason.get(r.name());
            return o == null ? new Outcome(r.name(), r.label(), 0, 0, 0)
                    : new Outcome(r.name(), r.label(), o.upheld(), o.rejected(), o.pending());
        }).toList();

        return new ReportDashboardDTO(days, repository.pendingCount(), handled.total(),
                handled.total() == 0 ? null : percent(handled.rejected(), handled.total()), handled.avgHours(),
                daily, reasons,
                reporters(days).stream().filter(r -> r.rank() != null).limit(TOP).toList(),
                repository.byChannel(since, TOP));
    }

    /** Đủ dài để còn thấy các lần đánh dấu dẫn tới lệnh khóa đang có hiệu lực. */
    private LocalDateTime marksSince(LocalDateTime now) {
        return now.minusDays(rules.getWindowDays() + rules.getSuspendDays());
    }

    private static List<LocalDateTime> times(List<AbuseMark> marks) {
        return marks.stream().map(AbuseMark::at).toList();
    }

    private static int percent(int part, int total) {
        return total == 0 ? 0 : Math.round(part * 100f / total);
    }
}
