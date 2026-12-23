package com.example.videoservice.service;

import com.example.videoservice.dto.CommentDTO;
import com.example.videoservice.entity.Comment;
import com.example.videoservice.entity.User;
import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;
import com.example.videoservice.repository.CommentRepository;
import com.example.videoservice.repository.UserRepository;
import com.example.videoservice.repository.VideoRepository;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class CommentService {
    @Autowired
    private CommentRepository commentRepository;

    @Autowired
    private VideoRepository videoRepository;

    @Autowired
    private UserRepository userRepository;

    /** userId lấy từ JWT. Video không tồn tại hoặc chưa COMPLETED thì trả 404. */
    public void createComment(CommentDTO.CreateRequest createRequest, Long userId) {
        Video video = videoRepository.findById(createRequest.videoId())
                .filter(v -> VideoStatus.COMPLETED.name().equals(v.getStatus()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Video not found: " + createRequest.videoId()));

        // bình luận gốc là level 1, trả lời thì cộng 1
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
    public List<CommentDTO.Response> getCommentsByVideoId(String videoId) {
        videoRepository.findById(videoId)
                .filter(v -> VideoStatus.COMPLETED.name().equals(v.getStatus()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Video not found: " + videoId));
        List<Comment> comments = commentRepository.findByVideoIdOrderByCreatedAtAsc(videoId);
        if (comments.isEmpty()) {
            return List.of();
        }
        Set<Long> userIds = comments.stream()
                .map(Comment::getUserId)
                .collect(Collectors.toSet());
        Map<Long, User> usersById = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        return comments.stream()
                .map(c -> {
                    User author = usersById.get(c.getUserId());
                    return new CommentDTO.Response(
                            c.getId(),
                            c.getContent(),
                            c.getUserId(),
                            c.getParentId(),
                            c.getLevel(),
                            c.getVideo().getId(),
                            c.getCreatedAt(),
                            author == null ? null : author.getUsername(),
                            authorName(author));
                })
                .toList();
    }

    /** Giống tên kênh: tên hiển thị, không có thì username. */
    private static String authorName(User u) {
        if (u == null) return null;
        return u.getDisplayName() == null || u.getDisplayName().isBlank() ? u.getUsername() : u.getDisplayName();
    }

    @Transactional
    public void deleteComment(Long commentId, Long userId) {
        Comment comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Comment not found: " + commentId));

        if (!comment.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "You do not have permission to delete this comment");
        }

        deleteCommentRecursively(commentId);
    }

    private void deleteCommentRecursively(Long commentId) {
        List<Comment> replies = commentRepository.findByParentId(commentId);
        for (Comment reply : replies) {
            deleteCommentRecursively(reply.getId());
        }
        commentRepository.deleteById(commentId);
    }
}
