import { useRef, useState, useEffect } from 'react';
import VideoCard from '../VideoCard.jsx';
import { VideoCardSkeleton } from '../Skeleton.jsx';
import { IconChevronRight } from '../icons.jsx';

/** Hàng video cuộn ngang có nút mũi tên trái/phải (kiểu Netflix). videos = null → đang tải. */
export default function VideoRow({ title, icon: Icon, subtitle, videos, onSeeAll }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ left: true, right: false });

  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdge({ left: el.scrollLeft <= 4, right: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };
  useEffect(update, [videos]);

  const scroll = (dir) => {
    const el = ref.current;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  if (videos && videos.length === 0) return null;
  return (
    <section className="mt-10">
      <div className="flex items-end justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">{Icon && <Icon className="w-5 h-5 text-accent" />}{title}</h2>
          {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
        </div>
        {onSeeAll && (
          <button onClick={onSeeAll} className="text-sm font-semibold text-muted hover:text-fg inline-flex items-center gap-1">
            Xem tất cả <IconChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="relative group/row">
        <div ref={ref} onScroll={update}
          className="flex gap-5 overflow-x-auto scroll-smooth snap-x pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(videos || Array.from({ length: 6 }, () => null)).map((v, i) => (
            <div key={v?.id || i} className="w-[300px] shrink-0 snap-start">
              {v ? <VideoCard video={v} /> : <VideoCardSkeleton />}
            </div>
          ))}
        </div>
        {!edge.left && <Arrow dir={-1} onClick={() => scroll(-1)} />}
        {!edge.right && videos && <Arrow dir={1} onClick={() => scroll(1)} />}
      </div>
    </section>
  );
}

function Arrow({ dir, onClick }) {
  return (
    <button onClick={onClick} aria-label={dir < 0 ? 'Cuộn trái' : 'Cuộn phải'}
      className={`absolute top-[84px] -translate-y-1/2 ${dir < 0 ? '-left-4' : '-right-4'} z-10 grid place-items-center w-11 h-11 rounded-full
        bg-surface-2/95 border border-line shadow-pop text-fg opacity-0 group-hover/row:opacity-100 hover:bg-accent hover:border-accent transition-all duration-200`}>
      <IconChevronRight className={`w-5 h-5 ${dir < 0 ? 'rotate-180' : ''}`} />
    </button>
  );
}
