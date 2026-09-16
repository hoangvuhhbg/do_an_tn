package com.example.videoservice.dto;

import jakarta.validation.constraints.NotBlank;

public final class CommentDTO {
    public record CreateRequest(
            @NotBlank(message = "Content can't be blank")
            String content,
            @NotBlank(message = "ParentComment ID can't be blank")
            int parentId,
            @NotBlank(message = "User ID can't be blank")
            String userId,
            @NotBlank(message = "Video ID can't be blank")
            String videoId,
            @NotBlank(message = "cmt lv can't be blank")
            int level
    ){}
}
