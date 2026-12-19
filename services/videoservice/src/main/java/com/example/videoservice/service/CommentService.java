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
                        "Video not found: " + createRequest.videoId()));

        // level do server tính: bình luận gốc = 1, trả lời = level của cha + 1
        int level = 1;
        if (createRequest.parentId() != null) {
            Comment parent = commentRepository.findById(createRequest.parentId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Parent comment does not exist: " + createRequest.parentId()));
            if (!parent.getVideo().getId().equals(video.getId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Parent comment does not belong to this video");
            }
            level = parent.getLevel() + 1;
        }

        Comment comment = new Comment();
        comment.setContent(createRequest.content());
        comment.setUserId(userId);
        comment.setParentId(createRequest.parentId());
        comment.setLevel(level);
        comment.setVideo(video);
        commentRepository.save(comment);
    }
}
