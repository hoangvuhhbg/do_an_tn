package com.example.videoservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class CommentDTO {
    public record CreateRequest(
            @NotBlank(message = "Content can't be blank")
            @Size(max = 255, message = "Comment must be at most 255 characters")
            String content,
            Long parentId,
            @NotBlank(message = "Video ID can't be blank")
            String videoId
    ){}
    public record Response(
            Long id,
            String content,
            Long userId,
            Long parentId,
            int level,
            String videoId,
            LocalDateTime createdAt,
            String username,
            /* Tên hiển thị, không đặt thì là username */
            String authorName
    ) {}
}
