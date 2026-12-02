const COLORS = ['#1F7A80', '#c2410c', '#a16207', '#15803d', '#0f766e', '#1d4ed8', '#6d28d9', '#be185d'];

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
