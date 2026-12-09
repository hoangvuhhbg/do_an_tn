package com.example.videoservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class CommentDTO {
    public record CreateRequest(
            @NotBlank(message = "Content can't be blank")
            @Size(max = 255, message = "Nội dung bình luận không được vượt quá 255 ký tự")
            String content,
            Long parentId,
            @NotBlank(message = "Video ID can't be blank")
            String videoId
    ){}
}
