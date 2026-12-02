/**
 * Quy đổi độ tương đồng cosine (−1…1) ra phần trăm "Phù hợp" (D14): pct = round((cos + 1) / 2 × 100).
 * Ví dụ với dữ liệu thật: cos 0,40 → 70%, cos 0,69 → 85%.
 */
export function matchPercent(cos) {
  if (cos == null || Number.isNaN(cos)) return null;
  return Math.round(((Math.max(-1, Math.min(1, cos)) + 1) / 2) * 100);
}
