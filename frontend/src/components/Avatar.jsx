const COLORS = ['#e5304a', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899'];

/** Ảnh đại diện chữ cái đầu, màu cố định theo tên (chưa có ảnh đại diện thật). */
export default function Avatar({ name = '?', size = 36, className = '' }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span className={`inline-grid place-items-center rounded-full font-semibold text-white shrink-0 select-none ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42, background: COLORS[h % COLORS.length] }}
      title={name}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
