package com.example.videoservice.controller;

import com.example.videoservice.dto.PublishVideoRequest;
import com.example.videoservice.dto.TranscodeResultDTO;
import com.example.videoservice.dto.VideoResponseDTO;
import com.example.videoservice.security.CurrentUser;
import com.example.videoservice.service.VideoService;
import com.example.videoservice.service.ViewCountService;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/videos")
@Slf4j
public class VideoController {
    @Autowired
    private VideoService videoService;

    @Autowired
    private ViewCountService viewCountService;

    private static final List<String> ALLOWED_VIDEO_TYPES = List.of(
            "video/mp4"
    );

    @PostMapping("/upload")
    public ResponseEntity<?> upload(@RequestParam("file") MultipartFile file){
        if(file.isEmpty()){
            return ResponseEntity.badRequest().body(Map.of("message", "Please choose a valid video file!"));
        }
        String contentType = file.getContentType();
        if(contentType == null || !ALLOWED_VIDEO_TYPES.contains(contentType)){
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                    "error", "INVALID_FILE_FORMAT",
                    "message", "Invalid file format! Only MP4, MKV and MOV are accepted."
            ));
        }
        try{
            String videoId = videoService.uploadRawVideo(file, CurrentUser.requireId());
            return ResponseEntity.ok(Map.of(
                    "message", "Video uploaded successfully!",
                    "videoId", videoId
            ));
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("message", e.getMessage()));
        }
    }
    @PutMapping("/publish")
    public ResponseEntity<VideoResponseDTO> publishVideo(
            @RequestPart("request") PublishVideoRequest request,
            @RequestPart(value = "thumbnailFile", required = false) MultipartFile thumbnailFile){
        return ResponseEntity.ok(videoService.publishVideo(request, thumbnailFile, CurrentUser.requireId()));
    }

    @PostMapping("/{videoId}/retry-transcode")
    public ResponseEntity<VideoResponseDTO> retryTranscode(@PathVariable String videoId) {
        return ResponseEntity.ok(videoService.retryTranscode(videoId, CurrentUser.requireId()));
    }

    @DeleteMapping("/{videoId}")
    public ResponseEntity<Void> deleteVideo(@PathVariable String videoId) {
        var user = CurrentUser.require();
        videoService.deleteVideo(videoId, user.userId(), user.isAdmin());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/sync-views")
    public ResponseEntity<Map<String, Object>> syncViews() {
        int syncedVideos = viewCountService.updateView();
        return ResponseEntity.ok(Map.of("syncedVideos", syncedVideos));
    }
    @GetMapping("/watch")
    public ResponseEntity<?> watchVideo(@RequestParam("v") String videoId){
        VideoResponseDTO videoResponseDTO = videoService.findByVideoId(videoId);
        return ResponseEntity.ok(videoResponseDTO);
    }

    @PatchMapping("/{videoId}/transcode-result")
    public ResponseEntity<Void> updateTranscodeResult(
            @PathVariable String videoId,
            @RequestBody TranscodeResultDTO result) {
        videoService.updateTranscodeResult(videoId, result);
        return ResponseEntity.ok().build();
    }
}
