package com.example.videoservice.dto;

import java.util.Map;

/**
 * Thông tin tham khảo cho admin ở một báo cáo.
 *
 * @param reporter            thống kê người báo cáo
 * @param tagRank             hạng để hiện tag, null nếu ngoài nhóm đầu
 * @param channelVideos       số video cùng kênh người này báo cáo gần đây, 0 nếu dưới ngưỡng cảnh báo
 * @param channelDays         khoảng ngày của channelVideos
 * @param pendingOnVideo      số báo cáo đang chờ của video
 * @param rejectedReasons     tên lý do → số lần đã bị bác bỏ ở video này
 * @param abuseLimit          số lần lạm dụng thì bị khóa quyền báo cáo
 * @param suspendDays         số ngày bị khóa
 */
public record ReportAlertsDTO(ReporterDTO reporter,
                              Integer tagRank,
                              int channelVideos,
                              int channelDays,
                              int pendingOnVideo,
                              Map<String, Integer> rejectedReasons,
                              int abuseLimit,
                              int suspendDays) {
}
