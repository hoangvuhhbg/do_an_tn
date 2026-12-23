import { useState } from 'react';
import { formatDuration } from '../utils/format';

const GRADIENTS = [
  'from-rose-600/70 to-orange-500/60', 'from-indigo-600/70 to-sky-500/60', 'from-emerald-600/70 to-teal-500/60',
  'from-fuchsia-600/70 to-purple-500/60', 'from-amber-600/70 to-red-500/60',
];

/**
 * Ảnh thu nhỏ 16:9. Ảnh ngang thì tràn khung; ảnh dọc (poster) thì đặt lên nền chính nó làm mờ;
 * không có ảnh thì hiện chữ cái đầu của tiêu đề.
 */
export default function Thumbnail({ src, title = '', duration, progress, className = '', rounded = 'rounded-xl' }) {
  const [failed, setFailed] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const hasImg = src && !failed;
  let h = 0;
  for (const c of title) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <div className={`relative aspect-video overflow-hidden bg-surface-3 ${rounded} ${className}`}>
      {hasImg ? (
        <>
          {portrait && (
            <img src={src} alt="" aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-40" />
          )}
          <img src={src} alt={title} loading="lazy" onError={() => setFailed(true)}
            onLoad={(e) => setPortrait(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)}
            className={`relative w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.05]
              ${portrait ? 'object-contain' : 'object-cover'}`} />
        </>
      ) : (
        <div className={`absolute inset-0 grid place-items-center bg-gradient-to-br ${GRADIENTS[h % GRADIENTS.length]}`}>
          <span className="text-4xl font-black text-white/80 drop-shadow">{title.charAt(0).toUpperCase() || '▶'}</span>
        </div>
      )}
      {duration > 0 && (
        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-semibold tracking-wide">
          {formatDuration(duration)}
        </span>
      )}
      {progress > 0 && (
        <div className="absolute bottom-0 inset-x-0 h-1 bg-white/30">
          <div className="h-full bg-brand" style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }} />
        </div>
      )}
    </div>
  );
}
