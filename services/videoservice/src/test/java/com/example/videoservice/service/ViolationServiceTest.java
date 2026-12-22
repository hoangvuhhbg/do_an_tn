package com.example.videoservice.service;

import com.example.videoservice.entity.*;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import com.example.videoservice.repository.ViolationRepository;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

/** Admin xử lý báo cáo: video bị khóa, riêng video chủ đã xóa thì giữ DELETED. */
@ExtendWith(MockitoExtension.class)
class ViolationServiceTest {

    @Mock ViolationRepository violationRepository;
    @Mock VideoRepository videoRepository;
    @Mock(answer = org.mockito.Answers.RETURNS_MOCKS) UserRepository userRepository;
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
}
