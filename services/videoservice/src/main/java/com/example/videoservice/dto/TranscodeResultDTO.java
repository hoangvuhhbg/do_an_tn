package com.example.videoservice.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class TranscodeResultDTO {
    private String status;
    private String objectKey;
    /** Thời lượng thật của file (giây), worker đọc bằng ffprobe. */
    private Integer durationSeconds;
}