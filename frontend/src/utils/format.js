/** Các hàm định dạng hiển thị (tiếng Anh). */

/** 125 thành "2:05", 3725 thành "1:02:05". */
export function formatDuration(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return '';
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** 950 thành "950", 1234 thành "1.2K", 2_500_000 thành "2.5M" */
export function formatCompact(n) {
  if (n == null) return '0';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function formatViews(n) {
  return `${formatCompact(n ?? 0)} ${n === 1 ? 'view' : 'views'}`;
}

/** Backend trả giờ không kèm múi giờ nên coi là giờ máy. */
function toDate(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "just now", "5 minutes ago", "3 months ago"… */
export function timeAgo(value) {
  const d = toDate(value);
  if (!d) return '';
  const diff = Math.max(0, (Date.now() - d.getTime()) / 1000);
  const units = [
    [365 * 24 * 3600, 'year'],
    [30 * 24 * 3600, 'month'],
    [7 * 24 * 3600, 'week'],
    [24 * 3600, 'day'],
    [3600, 'hour'],
    [60, 'minute'],
  ];
  for (const [sec, label] of units) {
    const count = Math.floor(diff / sec);
    if (diff >= sec) return `${count} ${label}${count === 1 ? '' : 's'} ago`;
  }
  return 'just now';
}

/** "Dec 2, 2026, 14:30" */
export function formatDateTime(value) {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleString('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

/** "December 2, 2026" */
export function formatDate(value) {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}
