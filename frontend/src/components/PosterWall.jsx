import { useEffect, useState } from 'react';
import { getPopular } from '../api/recommendations';

/**
 * Nền trang đăng nhập/đăng ký: lưới ảnh phim (video phổ biến) mờ, các cột cuộn dọc rất chậm ngược chiều nhau.
 * Lỗi API → không vẽ gì (giữ nền gradient sẵn có).
 */
export default function PosterWall() {
  const [images, setImages] = useState([]);
  useEffect(() => {
    getPopular('', 32).then((v) => setImages(v.map((x) => x.thumbnailUrl).filter(Boolean))).catch(() => {});
  }, []);
  if (images.length < 8) return null;

  const cols = 4;
  const columns = Array.from({ length: cols }, (_, c) => images.filter((_, i) => i % cols === c));
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div className="absolute -inset-[20%] flex gap-4 -rotate-[8deg] opacity-[0.5] saturate-[0.8]">
        {columns.map((col, c) => (
          <div key={c} className="flex-1 overflow-hidden">
            {/* nhân đôi danh sách để vòng lặp liền mạch (dịch -50%) */}
            <div className={`flex flex-col gap-4 ${c % 2 ? 'animate-marquee-down' : 'animate-marquee-up'}`}
              style={{ animationDuration: `${60 + c * 12}s` }}>
              {[...col, ...col].map((src, i) => (
                <img key={i} src={src} alt="" loading="lazy" className="w-full aspect-video object-cover rounded-xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/80 to-bg/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-bg via-transparent to-bg/70" />
    </div>
  );
}
