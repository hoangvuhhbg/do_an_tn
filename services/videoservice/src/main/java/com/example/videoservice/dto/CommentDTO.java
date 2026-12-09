package com.example.videoservice.dto;

import jakarta.validation.constraints.NotBlank;

public final class CommentDTO {
    public record CreateRequest(
            @NotBlank(message = "Content can't be blank")
            String content,
            Long parentId,
            @NotBlank(message = "Video ID can't be blank")
            String videoId,
            int level
    ){}
}
