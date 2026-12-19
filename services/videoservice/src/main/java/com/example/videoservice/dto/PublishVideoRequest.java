package com.example.videoservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PublishVideoRequest {

    @NotBlank(message = "Video ID is required")
    private String videoId;

    @NotBlank(message = "Video title is required")
    @Size(max = 255, message = "Title must be at most 255 characters")
    private String title;

    private String description;

    @Size(max = 255, message = "Genre must be at most 255 characters")
    private String genre;
}