import { useRef, useState, useEffect, useCallback } from 'react';
import { IconChevronRight } from './icons.jsx';

/**
 * Hàng cuộn ngang dùng chung: mờ dần ở mép còn nội dung ẩn + nút mũi tên (luôn hiện khi còn chỗ cuộn).
 * arrowTop: vị trí dọc nút (mặc định giữa hàng). deps: đổi thì đo lại.
 */
export default function ScrollRow({ children, className = '', arrowTop = '50%', deps = [], testId }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  const scroll = (dir) => {
    const el = ref.current;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  const L = 'black 0, black calc(100% - 56px), transparent 100%';
  const mask = edge.left && edge.right
    ? 'linear-gradient(to right, transparent 0, black 56px, black calc(100% - 56px), transparent 100%)'
    : edge.left ? 'linear-gradient(to right, transparent 0, black 56px, black 100%)'
    : edge.right ? `linear-gradient(to right, ${L})` : 'none';

  return (
    <div className="relative" data-testid={testId}>
      <div ref={ref} onScroll={update} style={{ WebkitMaskImage: mask, maskImage: mask }}
        className={`flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
        {children}
      </div>
      {edge.left && <Arrow dir={-1} top={arrowTop} onClick={() => scroll(-1)} />}
      {edge.right && <Arrow dir={1} top={arrowTop} onClick={() => scroll(1)} />}
    </div>
  );
}

function Arrow({ dir, top, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={dir < 0 ? 'Scroll left' : 'Scroll right'}
      style={{ top }}
      className={`absolute -translate-y-1/2 ${dir < 0 ? 'left-0' : 'right-0'} z-10 grid place-items-center w-9 h-9 rounded-full
        bg-surface-2/95 border border-line shadow-pop text-fg hover:bg-accent hover:text-white hover:border-accent transition-colors duration-200`}>
      <IconChevronRight className={`w-5 h-5 ${dir < 0 ? 'rotate-180' : ''}`} />
    </button>
  );
}
