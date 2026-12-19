package com.example.videoservice.service;

import com.example.videoservice.dto.PageDTO;
import com.example.videoservice.dto.VideoCardDTO;
import com.example.videoservice.repository.RecommendationVideoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

/** Phân trang của trang kênh: hasMore, offset, giới hạn size. */
@ExtendWith(MockitoExtension.class)
class ChannelVideoServiceTest {

    @Mock
    RecommendationVideoRepository videoRepository;
    @Mock
    RecommendationService recommendationService;
    @InjectMocks
    ChannelVideoService service;

    @BeforeEach
    void cardsFollowIds() {
        when(recommendationService.getVideosByIds(anyList())).thenAnswer(i ->
                i.<List<String>>getArgument(0).stream()
                        .map(id -> new VideoCardDTO(id, id, null, null, 0, null, null, null)).toList());
    }

    private static List<String> ids(int n) {
        return IntStream.range(0, n).mapToObj(i -> "v" + i).toList();
    }

    @Test
    void moreThanOnePageReturnsPageSizeAndHasMore() {
        when(videoRepository.findIdsByUploader(7L, 3, 2L)).thenReturn(ids(3));

        PageDTO<VideoCardDTO> result = service.videosOf(7L, 1, 2);

        assertEquals(List.of("v0", "v1"), result.items().stream().map(VideoCardDTO::id).toList());
        assertTrue(result.hasMore());
    }

    @Test
    void lastPageHasNoMore() {
        when(videoRepository.findIdsByUploader(7L, 25, 0L)).thenReturn(ids(24));

        PageDTO<VideoCardDTO> result = service.videosOf(7L, 0, 24);

        assertEquals(24, result.items().size());
        assertFalse(result.hasMore());
    }

    @Test
    void sizeAndPageAreClamped() {
        when(videoRepository.findIdsByUploader(7L, ChannelVideoService.MAX_SIZE + 1, 0L)).thenReturn(ids(1));
        service.videosOf(7L, -3, 1000);

        when(videoRepository.findIdsByUploader(7L, 2, 0L)).thenReturn(ids(1));
        service.videosOf(7L, 0, 0);

        verify(videoRepository).findIdsByUploader(7L, ChannelVideoService.MAX_SIZE + 1, 0L);
        verify(videoRepository).findIdsByUploader(7L, 2, 0L);
    }
}
