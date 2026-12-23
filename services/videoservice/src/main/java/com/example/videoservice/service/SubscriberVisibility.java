package com.example.videoservice.service;

import com.example.videoservice.entity.Video;
import com.example.videoservice.entity.VideoStatus;

public final class SubscriberVisibility {

    public static final String SQL = "v.status = 'COMPLETED'";

    private SubscriberVisibility() {
    }

    public static boolean isVisible(Video video) {
        return VideoStatus.COMPLETED.name().equals(video.getStatus());
    }
}
