package com.example.videoservice.service;

import com.example.videoservice.dto.VideoCardDTO;
import com.example.videoservice.service.RecommendationClient;
import com.example.videoservice.service.RecommendationService;
import com.example.videoservice.dto.SearchResponse;
import com.example.videoservice.repository.SearchVideoRepository;
import com.example.videoservice.service.SearchService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

/** Cách ghép kết quả và các tình huống lỗi / không có kết quả (bảng ở quyết định G2). */
@ExtendWith(MockitoExtension.class)
class SearchServiceTest {

    @Mock RecommendationClient client;
    @Mock SearchVideoRepository searchRepository;
    @Mock RecommendationService recommendationService;
    @Mock StringRedisTemplate redisTemplate;
    SearchService service;

    @BeforeEach
    void setUp() {
        service = new SearchService(client, searchRepository, recommendationService, redisTemplate);
        lenient().when(recommendationService.getVideosByIds(anyList())).thenAnswer(i ->
                i.<List<String>>getArgument(0).stream()
                        .map(id -> new VideoCardDTO(id, id, null, null, 0, null, null, null)).toList());
    }

    private SearchResponse search(List<String> byTitle, Optional<List<String>> semantic, int limit) {
        when(searchRepository.findIdsByTitle("war", limit)).thenReturn(byTitle);
        when(client.searchVideoIds("war", limit)).thenReturn(semantic);
        return service.search("war", limit);
    }

    private static List<String> ids(SearchResponse r) {
        return r.videos().stream().map(VideoCardDTO::id).toList();
    }

    @Test
    void khopTieuDeDungTruoc_boTrung() {
        SearchResponse r = search(List.of("t1", "t2"), Optional.of(List.of("s1", "t2", "s2")), 10);
        assertThat(r.source()).isEqualTo("semantic");
        assertThat(ids(r)).containsExactly("t1", "t2", "s1", "s2");
    }

    @Test
    void chiKhopTieuDe() {
        SearchResponse r = search(List.of("t1"), Optional.of(List.of()), 10);
        assertThat(r.source()).isEqualTo("semantic");
        assertThat(ids(r)).containsExactly("t1");
    }

    @Test
    void chiCoKetQuaTheoNghia() {
        SearchResponse r = search(List.of(), Optional.of(List.of("s1", "s2")), 10);
        assertThat(r.source()).isEqualTo("semantic");
        assertThat(ids(r)).containsExactly("s1", "s2");
    }

    @Test
    void khongCoKetQua_vanLaSemantic() {
        SearchResponse r = search(List.of(), Optional.of(List.of()), 10);
        assertThat(r.source()).isEqualTo("semantic");
        assertThat(r.videos()).isEmpty();
    }

    @Test
    void fastApiLoi_chiConTieuDe() {
        SearchResponse r = search(List.of("t1"), Optional.empty(), 10);
        assertThat(r.source()).isEqualTo("title");
        assertThat(ids(r)).containsExactly("t1");
    }

    @Test
    void fastApiLoi_khongKhopTieuDe() {
        SearchResponse r = search(List.of(), Optional.empty(), 10);
        assertThat(r.source()).isEqualTo("title");
        assertThat(r.videos()).isEmpty();
    }

    @Test
    void catTheoLimitSauKhiBoTrung() {
        SearchResponse r = search(List.of("t1", "t2"), Optional.of(List.of("t1", "s1", "s2")), 3);
        assertThat(ids(r)).containsExactly("t1", "t2", "s1");
    }

    @Test
    void gopKhoangTrangTrongTuKhoa() {
        service.search("  star \t wars ", 5);
        verify(searchRepository).findIdsByTitle("star wars", 5);
        verify(client).searchVideoIds("star wars", 5);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   ", "\t\n"})
    void tuKhoaTrong_400(String q) {
        assertBadRequest(q);
    }

    @Test
    void tuKhoaQuaDai_400() {
        assertBadRequest("a".repeat(201));
    }

    private void assertBadRequest(String q) {
        assertThatThrownBy(() -> service.search(q, 10))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(client, searchRepository);
    }
}
