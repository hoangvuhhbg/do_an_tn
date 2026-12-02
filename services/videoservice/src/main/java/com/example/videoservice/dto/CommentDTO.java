package com.example.videoservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public final class CommentDTO {
    public record CreateRequest(
            @NotBlank(message = "Content can't be blank")
            String content,
            Long parentId,
            @NotNull(message = "User ID can't be blank")
            Long userId,
            @NotBlank(message = "Video ID can't be blank")
            String videoId,
            int level
    ){}
}
