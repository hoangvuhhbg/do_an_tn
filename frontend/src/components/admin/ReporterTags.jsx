import { Link } from 'react-router-dom';
import Badge from '../Badge.jsx';
import { IconLock } from '../icons.jsx';
import { formatDateTime } from '../../utils/format';

/** Nhãn đang bị khóa quyền báo cáo, hoặc từng bị đánh dấu lạm dụng (quyết định C9). */
export function AbuseBadge({ reporter, abuseLimit }) {
  if (reporter.suspendedUntil) {
    const until = new Date(reporter.suspendedUntil);
    // Chỉ ghi ngày cho vừa cột, giờ chính xác hiện khi rê chuột
    return (
      <span title={`Cannot report until ${formatDateTime(until)}`}>
        <Badge tone="neutral" className="!bg-fg !text-white !border-fg">
          <IconLock className="w-3 h-3" /> Suspended until {until.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
        </Badge>
      </span>
    );
  }
  if (reporter.abuseMarks > 0) {
    return <Badge tone="danger">Flagged for abuse{abuseLimit ? ` (${reporter.abuseMarks}/${abuseLimit})` : ''}</Badge>;
  }
  return null;
}

/** Tag hạng, nhãn lạm dụng và số liệu của người báo cáo. */
export default function ReporterTags({ alerts, className = '' }) {
  const { reporter, tagRank, abuseLimit } = alerts;
  const handled = reporter.upheld + reporter.rejected;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {tagRank && (
        <Link to="/admin/reporters" title="Open the false reporter ranking">
          <Badge tone="warning" className="hover:border-warning">#{tagRank} False reporter</Badge>
        </Link>
      )}
      <AbuseBadge reporter={reporter} abuseLimit={abuseLimit} />
      {handled > 0 && (
        <span className="text-xs text-muted" title={`Last 30 days: ${reporter.upheld} upheld, ${reporter.rejected} rejected (${reporter.abusive} marked as abuse)`}>
          {reporter.rejected} of {handled} rejected
        </span>
      )}
    </div>
  );
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Các dòng cảnh báo của một báo cáo đang chờ: nhắm vào một kênh, lịch sử báo cáo của video. */
export function alertLines(alerts) {
  if (!alerts) return [];
  const lines = [];
  if (alerts.channelVideos > 0) {
    lines.push(`This user reported ${plural(alerts.channelVideos, 'video')} from this channel in ${alerts.channelDays} days`);
  }
  if (alerts.pendingOnVideo > 1) lines.push(`${alerts.pendingOnVideo} pending reports on this video`);
  for (const [reason, n] of Object.entries(alerts.rejectedReasons)) {
    lines.push(`“${reason}” was already rejected ${plural(n, 'time')} on this video`);
  }
  return lines;
}
