/**
 * Đổi cosine (-1 đến 1) ra phần trăm phù hợp: (cos + 1) / 2 × 100.
 * Ví dụ cos 0,40 ra 70%, cos 0,69 ra 85%.
 */
export function matchPercent(cos) {
  if (cos == null || Number.isNaN(cos)) return null;
  return Math.round(((Math.max(-1, Math.min(1, cos)) + 1) / 2) * 100);
}
