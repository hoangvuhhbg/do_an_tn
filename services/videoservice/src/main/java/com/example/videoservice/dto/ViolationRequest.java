package com.example.videoservice.dto;

import com.example.videoservice.entity.ViolationReason;

public record ViolationRequest(ViolationReason reason, String description) {
}
