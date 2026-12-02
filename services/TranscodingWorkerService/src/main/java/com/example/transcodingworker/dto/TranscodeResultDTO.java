package com.example.transcodingworker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class TranscodeResultDTO {
    private String status;
    private String objectKey;
    /** Thời lượng thật của file (giây, ffprobe). Chỉ gửi khi COMPLETED. */
    private Integer durationSeconds;

    public TranscodeResultDTO(String status, String objectKey) {
        this(status, objectKey, null);
    }
}