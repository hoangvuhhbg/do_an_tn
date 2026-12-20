import { Link } from 'react-router-dom';
import Thumbnail from './Thumbnail.jsx';
import Button from './Button.jsx';
import ChannelLink from './ChannelLink.jsx';
import { formatViews } from '../utils/format';
import { genreLabel, splitGenres } from '../utils/genres';

/** Một dòng video trong Lịch sử xem / Video đã thích: ảnh (có thanh tiến độ), thông tin, nút thao tác. */
export default function ActivityRow({ video, progress, meta, action }) {
  const to = `/watch?v=${encodeURIComponent(video.id)}`;
  return (
    <div className="group flex gap-5 items-start p-3 -mx-3 rounded-xl hover:bg-surface/70 transition-colors">
      <Link to={to} className="relative w-64 shrink-0">
        <Thumbnail src={video.thumbnailUrl} title={video.title} duration={video.durationSeconds} rounded="rounded-lg" />
        {progress != null && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/30 rounded-b-lg overflow-hidden">
            <div className="h-full bg-brand" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
      </Link>
      <div className="flex-1 min-w-0 py-1">
        <Link to={to} className="text-[17px] font-semibold leading-snug line-clamp-2 hover:text-accent">{video.title}</Link>
        <p className="text-[13px] text-muted mt-1">
          <ChannelLink channelId={video.channelId} linkClassName="hover:text-fg hover:underline">{video.channelName || 'Unknown channel'}</ChannelLink>
          {' '}· {formatViews(video.viewCount)}
        </p>
        <p className="text-[13px] text-subtle mt-0.5">{meta}</p>
        {splitGenres(video.genre).length > 0 && (
          <p className="text-[12px] text-subtle mt-2">{splitGenres(video.genre).map(genreLabel).join(' · ')}</p>
        )}
      </div>
      <div className="shrink-0 pt-1">{action}</div>
    </div>
  );
}

export function ActivityRowSkeleton() {
  return (
    <div className="flex gap-5 py-3">
      <div className="skeleton w-64 aspect-video rounded-lg" />
      <div className="flex-1 space-y-2 py-1"><div className="skeleton h-5 w-2/3" /><div className="skeleton h-3 w-1/3" /><div className="skeleton h-3 w-1/4" /></div>
    </div>
  );
}
