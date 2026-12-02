package com.example.videoservice.recommendation.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.recommendation.dto.LikeStatusDTO;
import com.example.videoservice.recommendation.entity.Like;
import com.example.videoservice.recommendation.repository.LikeRepository;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Thích / bỏ thích (toggle, quyết định D5). Mỗi lần đổi thì xóa cache gợi ý của user. */
@Service
@RequiredArgsConstructor
public class LikeService {

    private final LikeRepository likeRepository;
    private final VideoRepository videoRepository;
    private final UserRepository userRepository;
    private final RecommendationCache cache;

    @Transactional
    public LikeStatusDTO toggle(Long userId, String videoId) {
        Video video = requireCompleted(videoRepository, videoId);
        boolean liked;
        var existing = likeRepository.findByUser_IdAndVideo_Id(userId, videoId);
        if (existing.isPresent()) {
            likeRepository.delete(existing.get());
            liked = false;
        } else {
            Like like = new Like();
            like.setUser(userRepository.getReferenceById(userId));
            like.setVideo(video);
            likeRepository.save(like);
            liked = true;
        }
        likeRepository.flush();
        cache.evict(userId);
        return new LikeStatusDTO(liked, likeRepository.countByVideo_Id(videoId));
    }

    @Transactional(readOnly = true)
    public LikeStatusDTO status(Long userIdOrNull, String videoId) {
        if (!videoRepository.existsById(videoId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy video " + videoId);
        }
        boolean liked = userIdOrNull != null && likeRepository.existsByUser_IdAndVideo_Id(userIdOrNull, videoId);
        return new LikeStatusDTO(liked, likeRepository.countByVideo_Id(videoId));
    }

    /** Chỉ tương tác được với video đang COMPLETED (không phải đang xử lý, lỗi hay bị khóa). */
    static Video requireCompleted(VideoRepository repo, String videoId) {
        Video video = repo.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy video " + videoId));
        if (!VideoStatus.COMPLETED.name().equals(video.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Video không ở trạng thái xem được");
        }
        return video;
    }
}
