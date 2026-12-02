/** Các hàm định dạng hiển thị (tiếng Việt). */

/** 125 → "2:05", 3725 → "1:02:05". */
export function formatDuration(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return '';
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** 950 → "950", 1234 → "1,2 N", 2_500_000 → "2,5 Tr" (kiểu YouTube tiếng Việt). */
export function formatCompact(n) {
  if (n == null) return '0';
  if (n < 1000) return String(n);
  const fmt = (v) => v.toLocaleString('vi-VN', { maximumFractionDigits: v < 10 ? 1 : 0 });
  if (n < 1_000_000) return `${fmt(n / 1000)} N`;
  if (n < 1_000_000_000) return `${fmt(n / 1_000_000)} Tr`;
  return `${fmt(n / 1_000_000_000)} T`;
}

export function formatViews(n) {
  return `${formatCompact(n ?? 0)} lượt xem`;
}

/** Backend trả LocalDateTime không có múi giờ ("2026-12-02T10:00:00") → hiểu là giờ máy. */
function toDate(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "vừa xong", "5 phút trước", "3 tháng trước"… */
export function timeAgo(value) {
  const d = toDate(value);
  if (!d) return '';
  const diff = Math.max(0, (Date.now() - d.getTime()) / 1000);
  const units = [
    [365 * 24 * 3600, 'năm'],
    [30 * 24 * 3600, 'tháng'],
    [7 * 24 * 3600, 'tuần'],
    [24 * 3600, 'ngày'],
    [3600, 'giờ'],
    [60, 'phút'],
  ];
  for (const [sec, label] of units) {
    if (diff >= sec) return `${Math.floor(diff / sec)} ${label} trước`;
  }
  return 'vừa xong';
}

/** "02/12/2026 14:30" */
export function formatDateTime(value) {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** "2 tháng 12, 2026" */
export function formatDate(value) {
  const d = toDate(value);
  if (!d) return '';
  return d.toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' });
}
