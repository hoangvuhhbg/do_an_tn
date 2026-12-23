package com.example.videoservice.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** Các con số của quy tắc chống báo cáo sai (quyết định C9), đổi được trong application.yaml. */
@Component
@ConfigurationProperties(prefix = "violation")
@Getter
@Setter
public class ReportRules {
    /** Số báo cáo đang chờ tối đa của một người. */
    private int maxPending = 3;
    /** Bị đánh dấu lạm dụng đủ số lần này trong windowDays ngày thì khóa quyền báo cáo suspendDays ngày. */
    private int abuseLimit = 2;
    private int windowDays = 30;
    private int suspendDays = 7;
    /** Vào bảng xếp hạng khi sai từ rankMinWrong lần và tỉ lệ sai từ rankMinWrongPercent %. */
    private int rankMinWrong = 3;
    private int rankMinWrongPercent = 50;
    /** Chỉ những người trong nhóm đầu này có tag hạng ở danh sách báo cáo. */
    private int rankTagTop = 10;
    /** Cảnh báo khi một người báo cáo từ channelAlertVideos video của cùng kênh trong channelAlertDays ngày. */
    private int channelAlertVideos = 5;
    private int channelAlertDays = 7;
}
