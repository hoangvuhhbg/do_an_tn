package com.example.videoservice.service;

import com.example.videoservice.dto.CommentDTO;
import com.example.videoservice.entity.Comment;
import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.repository.CommentRepository;
import com.example.videoservice.repository.VideoRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CommentService {
    @Autowired
    private CommentRepository commentRepository;

    @Autowired
    private VideoRepository videoRepository;

    /** userId lấy từ JWT (không nhận từ body). Video không tồn tại hoặc chưa COMPLETED (kể cả BLOCKED) → 404. */
    public void createComment(CommentDTO.CreateRequest createRequest, Long userId) {
        Video video = videoRepository.findById(createRequest.videoId())
                .filter(v -> VideoStatus.COMPLETED.name().equals(v.getStatus()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy video: " + createRequest.videoId()));

        if(createRequest.parentId() != null && !commentRepository.existsById(createRequest.parentId())){
            throw new RuntimeException("parent comment not found");
        }

        Comment comment = new Comment();
        comment.setContent(createRequest.content());
        comment.setUserId(userId);
        comment.setParentId(createRequest.parentId());
        comment.setLevel(setLevel(createRequest.level()));
        comment.setVideo(video);
        commentRepository.save(comment);
    }
    private int setLevel(int level) {
        if(level < 1) return 1;
        return Math.max(level + 1, 2);
    }
}
