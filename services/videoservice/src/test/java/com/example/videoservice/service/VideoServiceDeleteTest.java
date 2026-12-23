package com.example.videoservice.service;

import com.example.videoservice.dto.TranscodeResultDTO;
import com.example.videoservice.entity.User;
import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.entity.ViolationStatus;
import com.example.videoservice.repository.VideoRepository;
import com.example.videoservice.repository.ViolationRepository;
import io.minio.ListObjectsArgs;
import io.minio.MinioClient;
import io.minio.RemoveObjectArgs;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Chủ video xóa video (xóa mềm DELETED) và worker báo kết quả cho video đã xóa. */
@ExtendWith(MockitoExtension.class)
class VideoServiceDeleteTest {

    @Mock VideoRepository videoRepository;
    @Mock ViolationRepository violationRepository;
    @Mock MinioClient minioClient;
    @Mock ApplicationEventPublisher eventPublisher;
    @InjectMocks VideoService service;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(service, "rawBucket", "raw-videos");
        ReflectionTestUtils.setField(service, "hlsBucket", "hls-videos");
        ReflectionTestUtils.setField(service, "thumbnailBucket", "thumbnails");
    }

    private static Video video(String id, String status, long ownerId, String objectKey) {
        User owner = new User();
        ReflectionTestUtils.setField(owner, "id", ownerId);
        Video v = new Video();
        v.setId(id);
        v.setStatus(status);
        v.setUploader(owner);
        v.setObjectKey(objectKey);
        return v;
    }

    @Test
    void chuVideoXoa_chuyenDeleted_vaXoaFile() throws Exception {
        Video v = video("abc", VideoStatus.COMPLETED.name(), 7L, "abc/master.m3u8");
        when(videoRepository.findById("abc")).thenReturn(Optional.of(v));
        when(videoRepository.countByObjectKeyAndIdNot("abc/master.m3u8", "abc")).thenReturn(0L);
        when(minioClient.listObjects(any(ListObjectsArgs.class))).thenReturn(List.of());

        service.deleteVideo("abc", 7L);

        assertEquals(VideoStatus.DELETED.name(), v.getStatus());
        verify(videoRepository).save(v);
        ArgumentCaptor<RemoveObjectArgs> removed = ArgumentCaptor.forClass(RemoveObjectArgs.class);
        verify(minioClient, times(2)).removeObject(removed.capture());
        assertEquals(List.of("raw-videos/abc.mp4", "thumbnails/abc"),
                removed.getAllValues().stream().map(a -> a.bucket() + "/" + a.object()).toList());
        ArgumentCaptor<ListObjectsArgs> listed = ArgumentCaptor.forClass(ListObjectsArgs.class);
        verify(minioClient).listObjects(listed.capture());
        assertEquals("abc/", listed.getValue().prefix());
    }

    @Test
    void videoMauDungChungHls_khongXoaThuMucHls() {
        Video v = video("abc", VideoStatus.COMPLETED.name(), 7L, "shared/master.m3u8");
        when(videoRepository.findById("abc")).thenReturn(Optional.of(v));
        when(videoRepository.countByObjectKeyAndIdNot("shared/master.m3u8", "abc")).thenReturn(1632L);

        service.deleteVideo("abc", 7L);

        assertEquals(VideoStatus.DELETED.name(), v.getStatus());
        verify(minioClient, never()).listObjects(any(ListObjectsArgs.class));
    }

    @Test
    void khongPhaiChu_403() {
        when(videoRepository.findById("abc"))
                .thenReturn(Optional.of(video("abc", VideoStatus.COMPLETED.name(), 7L, "abc/master.m3u8")));

        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.deleteVideo("abc", 8L));
        assertEquals(HttpStatus.FORBIDDEN, e.getStatusCode());
        verify(videoRepository, never()).save(any());
    }

    @Test
    void videoBiKhoa_409() {
        when(videoRepository.findById("abc"))
                .thenReturn(Optional.of(video("abc", VideoStatus.BLOCKED.name(), 7L, "abc/master.m3u8")));

        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.deleteVideo("abc", 7L));
        assertEquals(HttpStatus.CONFLICT, e.getStatusCode());
        verify(videoRepository, never()).save(any());
    }

    @Test
    void conBaoCaoChoXuLy_409() {
        when(videoRepository.findById("abc"))
                .thenReturn(Optional.of(video("abc", VideoStatus.COMPLETED.name(), 7L, "abc/master.m3u8")));
        when(violationRepository.existsByVideo_IdAndStatus("abc", ViolationStatus.PENDING)).thenReturn(true);

        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.deleteVideo("abc", 7L));
        assertEquals(HttpStatus.CONFLICT, e.getStatusCode());
        verify(videoRepository, never()).save(any());
        verifyNoInteractions(minioClient);
    }

    @Test
    void daXoaHoacKhongCo_404() {
        when(videoRepository.findById("abc"))
                .thenReturn(Optional.of(video("abc", VideoStatus.DELETED.name(), 7L, "abc/master.m3u8")));
        when(videoRepository.findById("zzz")).thenReturn(Optional.empty());

        assertEquals(HttpStatus.NOT_FOUND,
                assertThrows(ResponseStatusException.class, () -> service.deleteVideo("abc", 7L)).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND,
                assertThrows(ResponseStatusException.class, () -> service.deleteVideo("zzz", 7L)).getStatusCode());
    }

    @Test
    void workerBaoXongSauKhiXoa_khongHienLai_khongTaoEmbedding() {
        // query cập nhật bỏ qua video DELETED nên trả 0 dòng
        when(videoRepository.updateTranscodeResult(eq("abc"), eq("COMPLETED"), any(), any(), any(), any())).thenReturn(0);
        when(videoRepository.findById("abc"))
                .thenReturn(Optional.of(video("abc", VideoStatus.DELETED.name(), 7L, "abc.mp4")));
        when(minioClient.listObjects(any(ListObjectsArgs.class))).thenReturn(List.of());

        service.updateTranscodeResult("abc", new TranscodeResultDTO("COMPLETED", "abc/master.m3u8", 120));

        verify(eventPublisher, never()).publishEvent(any());
        verify(minioClient).listObjects(any(ListObjectsArgs.class));   // dọn file HLS worker vừa tải lên
    }
}
