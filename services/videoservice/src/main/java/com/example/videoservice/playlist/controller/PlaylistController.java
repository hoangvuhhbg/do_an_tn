package com.example.videoservice.playlist.controller;

import com.example.videoservice.playlist.dto.*;
import com.example.videoservice.playlist.service.PlaylistService;
import com.example.videoservice.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** API playlist (đều cần JWT, cấu hình ở SecurityConfig). */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class PlaylistController {

    private final PlaylistService service;

    @GetMapping("/playlists")
    public List<PlaylistSummaryDTO> list() {
        return service.list(CurrentUser.requireId());
    }

    @PostMapping("/playlists")
    @ResponseStatus(HttpStatus.CREATED)
    public PlaylistSummaryDTO create(@RequestBody PlaylistRequest body) {
        return service.create(CurrentUser.requireId(), body.name());
    }

    @DeleteMapping("/playlists/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(CurrentUser.requireId(), id);
    }

    @GetMapping("/playlists/{id}")
    public PlaylistDetailDTO detail(@PathVariable Long id) {
        return service.detail(CurrentUser.requireId(), id);
    }

    @PostMapping("/playlists/{id}/videos")
    public PlaylistVideoStateDTO addVideo(@PathVariable Long id, @RequestBody AddVideoRequest body) {
        return service.addVideo(CurrentUser.requireId(), id, body.videoId());
    }

    @DeleteMapping("/playlists/{id}/videos/{videoId}")
    public PlaylistVideoStateDTO removeVideo(@PathVariable Long id, @PathVariable String videoId) {
        return service.removeVideo(CurrentUser.requireId(), id, videoId);
    }

    @GetMapping("/videos/{videoId}/playlists")
    public List<PlaylistContainsDTO> forVideo(@PathVariable String videoId) {
        return service.forVideo(CurrentUser.requireId(), videoId);
    }
}
