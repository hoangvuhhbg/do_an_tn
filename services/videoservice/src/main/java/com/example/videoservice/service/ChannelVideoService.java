package com.example.videoservice.service;

import com.example.videoservice.dto.PageDTO;
import com.example.videoservice.dto.VideoCardDTO;
import com.example.videoservice.repository.RecommendationVideoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Video cho trang kênh, kênh ở đây là người đăng.
 * Không kiểm tra kênh có tồn tại không, việc đó user-service lo.
 */
@Service
@RequiredArgsConstructor
public class ChannelVideoService {

    static final int MAX_SIZE = 60;

    private final RecommendationVideoRepository videoRepository;
    private final RecommendationService recommendationService;

    public PageDTO<VideoCardDTO> videosOf(Long channelId, int page, int size) {
        int s = Math.max(1, Math.min(size, MAX_SIZE));
        long offset = (long) Math.max(page, 0) * s;
        // Lấy dư 1 id để biết còn trang sau hay không, khỏi phải đếm tổng
        List<String> ids = videoRepository.findIdsByUploader(channelId, s + 1, offset);
        boolean hasMore = ids.size() > s;
        return new PageDTO<>(recommendationService.getVideosByIds(hasMore ? ids.subList(0, s) : ids), hasMore);
    }
}
