package com.example.videoservice.violation.dto;

import com.example.videoservice.violation.entity.ViolationReason;

public record ViolationRequest(ViolationReason reason, String description) {
}
