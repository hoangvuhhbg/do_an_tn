package com.example.videoservice.dto;

/** Video bị báo cáo để admin xem lại, kể cả khi đã khóa. */
public record AdminVideoDTO(String id, String title, String description, String status,
                            String uploader, String url) {
}
