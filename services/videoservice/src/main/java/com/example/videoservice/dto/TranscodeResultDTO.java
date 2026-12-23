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
    /** Lý do lỗi khi status là FAILED. */
    private String errorMessage;

    public TranscodeResultDTO(String status, String objectKey, Integer durationSeconds) {
        this(status, objectKey, durationSeconds, null);
    }
}