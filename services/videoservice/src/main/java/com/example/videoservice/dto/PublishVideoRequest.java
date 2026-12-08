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

    @NotBlank(message = "Video ID không được để trống")
    private String videoId;

    @NotBlank(message = "Tiêu đề video không được để trống")
    @Size(max = 255, message = "Tiêu đề không được vượt quá 255 ký tự")
    private String title;

    private String description;

    @Size(max = 255, message = "Thể loại không được vượt quá 255 ký tự")
    private String genre;
}