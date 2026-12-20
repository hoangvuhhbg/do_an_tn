package com.example.videoservice.controller;

import com.example.videoservice.dto.CommentDTO;
import com.example.videoservice.security.CurrentUser;
import com.example.videoservice.service.CommentService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/comments")
public class CommentController {
    @Autowired
    private CommentService commentService;

    @PostMapping("/upload")
    public ResponseEntity<?> addComment(@Valid @RequestBody CommentDTO.CreateRequest createRequest) {
        commentService.createComment(createRequest, CurrentUser.requireId());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/video/{videoId}")
    public ResponseEntity<List<CommentDTO.Response>> getCommentsByVideoId(@PathVariable String videoId) {
        return ResponseEntity.ok(commentService.getCommentsByVideoId(videoId));
    }

    @DeleteMapping("/{commentId}")
    public ResponseEntity<?> deleteComment(@PathVariable Long commentId) {
        commentService.deleteComment(commentId, CurrentUser.requireId());
        return ResponseEntity.noContent().build();
    }
}