package com.example.videoservice.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.dto.*;
import com.example.videoservice.entity.Playlist;
import com.example.videoservice.entity.PlaylistItem;
import com.example.videoservice.repository.PlaylistItemRepository;
import com.example.videoservice.repository.PlaylistRepository;
import com.example.videoservice.service.RecommendationService;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;

/** Nghiệp vụ playlist. Chỉ chủ playlist được xem và sửa, người khác bị 403. */
@Service
@RequiredArgsConstructor
public class PlaylistService {

    static final int MAX_NAME = 100;

    private final PlaylistRepository playlistRepository;
    private final PlaylistItemRepository itemRepository;
    private final VideoRepository videoRepository;
    private final UserRepository userRepository;
    private final RecommendationService recommendationService;
    private final InteractionLock interactionLock;

    @Transactional(readOnly = true)
    public List<PlaylistSummaryDTO> list(Long userId) {
        return playlistRepository.findSummaries(userId).stream().map(PlaylistService::toSummary).toList();
    }

    @Transactional
    public PlaylistSummaryDTO create(Long userId, String rawName) {
        String name = rawName == null ? "" : rawName.trim();
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Playlist name is required");
        }
        if (name.length() > MAX_NAME) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Playlist name must be at most " + MAX_NAME + " characters");
        }
        Playlist p = new Playlist();
        p.setName(name);
        p.setUser(userRepository.getReferenceById(userId));
        playlistRepository.saveAndFlush(p);
        return toSummary(playlistRepository.findSummaryById(p.getId()).get(0));
    }

    @Transactional
    public void delete(Long userId, Long playlistId) {
        Playlist p = requireOwned(userId, playlistId);
        itemRepository.deleteByPlaylist(p.getId());
        playlistRepository.delete(p);
    }

    @Transactional(readOnly = true)
    public PlaylistDetailDTO detail(Long userId, Long playlistId) {
        Playlist p = requireOwned(userId, playlistId);
        // video bị khóa tự ẩn vì getVideosByIds chỉ trả COMPLETED
        var videos = recommendationService.getVideosByIds(itemRepository.findVideoIds(p.getId()));
        return new PlaylistDetailDTO(p.getId(), p.getName(), p.getCreatedAt(), videos);
    }

    @Transactional
    public PlaylistVideoStateDTO addVideo(Long userId, Long playlistId, String videoId) {
        Playlist p = requireOwned(userId, playlistId);
        if (videoId == null || videoId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "videoId is required");
        }
        Video video = videoRepository.findById(videoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Video not found: " + videoId));
        if (!VideoStatus.COMPLETED.name().equals(video.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This video is not available and cannot be added to a playlist");
        }
        interactionLock.lock("playlist", playlistId, videoId);
        if (!itemRepository.existsByPlaylist_IdAndVideo_Id(playlistId, videoId)) {
            PlaylistItem item = new PlaylistItem();
            item.setPlaylist(p);
            item.setVideo(video);
            itemRepository.saveAndFlush(item);
        }
        return state(p, videoId);
    }

    @Transactional
    public PlaylistVideoStateDTO removeVideo(Long userId, Long playlistId, String videoId) {
        Playlist p = requireOwned(userId, playlistId);
        itemRepository.deleteByPlaylistAndVideo(playlistId, videoId);
        return state(p, videoId);
    }

    @Transactional(readOnly = true)
    public List<PlaylistContainsDTO> forVideo(Long userId, String videoId) {
        List<PlaylistSummaryDTO> mine = list(userId);
        if (mine.isEmpty()) {
            return List.of();
        }
        var ids = mine.stream().map(PlaylistSummaryDTO::id).toList();
        var containing = itemRepository.findPlaylistIdsContaining(videoId, ids);
        return mine.stream().map(s -> new PlaylistContainsDTO(s.id(), s.name(), containing.contains(s.id()))).toList();
    }

    private PlaylistVideoStateDTO state(Playlist p, String videoId) {
        long count = playlistRepository.findSummaryById(p.getId()).stream()
                .mapToLong(r -> ((Number) r[3]).longValue()).findFirst().orElse(0);
        return new PlaylistVideoStateDTO(p.getId(), videoId,
                itemRepository.existsByPlaylist_IdAndVideo_Id(p.getId(), videoId), count);
    }

    /** 404 nếu không có playlist, 403 nếu không phải của mình. */
    private Playlist requireOwned(Long userId, Long playlistId) {
        Playlist p = playlistRepository.findById(playlistId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Playlist not found: " + playlistId));
        if (!p.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have access to this playlist");
        }
        return p;
    }

    private static PlaylistSummaryDTO toSummary(Object[] r) {
        LocalDateTime created = r[2] instanceof Timestamp t ? t.toLocalDateTime() : (LocalDateTime) r[2];
        return new PlaylistSummaryDTO(((Number) r[0]).longValue(), (String) r[1], created,
                ((Number) r[3]).longValue(), (String) r[4]);
    }
}
