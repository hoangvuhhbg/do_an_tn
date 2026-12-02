package com.example.videoservice.violation.dto;

/** Video bị báo cáo, để admin đối chiếu (kể cả khi đã BLOCKED). url = playlist HLS. */
public record AdminVideoDTO(String id, String title, String description, String status,
                            String uploader, String url) {
}
