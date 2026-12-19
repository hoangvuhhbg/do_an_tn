package com.example.videoservice.entity;

/** Lý do báo cáo cố định (quyết định C2). */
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
