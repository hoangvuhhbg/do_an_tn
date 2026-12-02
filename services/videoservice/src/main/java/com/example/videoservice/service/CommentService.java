package com.example.videoservice.service;

import com.example.videoservice.dto.CommentDTO;
import com.example.videoservice.entity.Comment;
import com.example.videoservice.entity.Video;
import com.example.videoservice.repository.CommentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

@Service
public class CommentService {
    @Autowired
    private CommentRepository commentRepository;

    public void createComment(CommentDTO.CreateRequest createRequest) {
        Video video = new Video();
        video.setId(createRequest.videoId());

        if(createRequest.parentId() != null && !commentRepository.existsById(createRequest.parentId())){
            throw new RuntimeException("parent comment not found");
        }

        Comment comment = new Comment();
        comment.setContent(createRequest.content());
        comment.setUserId(createRequest.userId());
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
