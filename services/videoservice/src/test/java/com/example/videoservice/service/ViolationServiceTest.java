package com.example.videoservice.service;

import com.example.videoservice.config.ReportRules;
import com.example.videoservice.entity.*;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import com.example.videoservice.repository.ViolationRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.web.server.ResponseStatusException;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** Quy tắc gửi báo cáo (C9) và admin xử lý báo cáo. */
@ExtendWith(MockitoExtension.class)
class ViolationServiceTest {

    @Mock ViolationRepository violationRepository;
    @Mock VideoRepository videoRepository;
    @Mock(answer = org.mockito.Answers.RETURNS_MOCKS) UserRepository userRepository;
    @Mock InteractionLock interactionLock;
    @Mock ReportStatsService statsService;
    @Spy ReportRules rules = new ReportRules();
    @InjectMocks ViolationService service;

    @ParameterizedTest
    @CsvSource({"COMPLETED, BLOCKED", "DELETED, DELETED"})
    void resolve_dongBaoCao(String before, String after) {
        Video video = new Video();
        video.setId("abc");
        video.setStatus(before);
        Violation v = new Violation();
        v.setVideo(video);
        v.setUser(Mockito.mock(User.class));
        v.setReason(ViolationReason.SPAM);
        v.setStatus(ViolationStatus.PENDING);
        when(violationRepository.findById(1L)).thenReturn(Optional.of(v));
        when(violationRepository.findByVideo_IdAndStatus("abc", ViolationStatus.PENDING)).thenReturn(List.of(v));

        service.resolve(9L, 1L, "note");

        assertEquals(after, video.getStatus());
        assertEquals(ViolationStatus.RESOLVED, v.getStatus());
    }

    /** Gửi báo cáo, trả mã HTTP lỗi hoặc 201. */
    private int report(ViolationReason reason, String description) {
        Video video = new Video();
        video.setId("abc");
        video.setStatus("COMPLETED");
        Mockito.lenient().when(videoRepository.findById("abc")).thenReturn(Optional.of(video));
        try {
            service.report(1L, "abc", reason, description);
            return 201;
        } catch (ResponseStatusException e) {
            return e.getStatusCode().value();
        }
    }

    private void rejectedBefore(ViolationReason reason) {
        Mockito.lenient().when(violationRepository.existsByUser_IdAndVideo_IdAndReasonAndStatus(
                1L, "abc", reason, ViolationStatus.REJECTED)).thenReturn(true);
    }

    @Test
    void report_lyDoDaBiBacBo_chiChanDungLyDoDo() {
        rejectedBefore(ViolationReason.SPAM);
        assertEquals(409, report(ViolationReason.SPAM, null));
        assertEquals(201, report(ViolationReason.COPYRIGHT, null));
    }

    @Test
    void report_lyDoKhac_batBuocMoTa_khongChanLap() {
        rejectedBefore(ViolationReason.OTHER);
        assertEquals(400, report(ViolationReason.OTHER, "  "));
        assertEquals(201, report(ViolationReason.OTHER, "Scam link at 0:30"));
    }

    @ParameterizedTest
    @CsvSource({"2, 201", "3, 429"})
    void report_gioiHanBaoCaoDangCho(long pending, int expected) {
        when(violationRepository.countByUser_IdAndStatus(1L, ViolationStatus.PENDING)).thenReturn(pending);
        assertEquals(expected, report(ViolationReason.SPAM, null));
    }

    @Test
    void report_dangBiKhoaQuyen() {
        when(statsService.suspendedUntil(1L)).thenReturn(LocalDateTime.now().plusDays(1));
        assertEquals(403, report(ViolationReason.SPAM, null));
        Mockito.verify(violationRepository, Mockito.never()).saveAndFlush(any());
    }

    @ParameterizedTest
    @CsvSource({"true", "false"})
    void reject_danhDauLamDung(boolean abusive) {
        Video video = new Video();
        video.setStatus("COMPLETED");
        Violation v = new Violation();
        v.setVideo(video);
        v.setUser(Mockito.mock(User.class));
        v.setReason(ViolationReason.SPAM);
        when(violationRepository.findById(1L)).thenReturn(Optional.of(v));

        service.reject(9L, 1L, null, abusive);

        assertEquals(abusive, v.isAbusive());
        assertEquals(ViolationStatus.REJECTED, v.getStatus());
        assertEquals("COMPLETED", video.getStatus());
    }
}
