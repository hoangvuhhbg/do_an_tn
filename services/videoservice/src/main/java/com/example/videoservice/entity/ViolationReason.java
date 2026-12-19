package com.example.videoservice.entity;

/** Các lý do báo cáo. */
public enum ViolationReason {
    COPYRIGHT("Copyright infringement"),
    NOT_FOR_CHILDREN("Not suitable for children"),
    VIOLENCE("Violent content"),
    SPAM("Spam"),
    OTHER("Other");

    private final String label;

    ViolationReason(String label) { this.label = label; }

    public String label() { return label; }
}
