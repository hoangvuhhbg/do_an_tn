import { Link } from 'react-router-dom';
import Avatar from './Avatar.jsx';
import Thumbnail from './Thumbnail.jsx';
import { formatViews, timeAgo } from '../utils/format';
import { matchPercent } from '../utils/match';
import { IconSparkles } from './icons.jsx';

/**
 * Thẻ video (VideoItem trong thiết kế): thumbnail + thời lượng, tiêu đề, tên kênh, lượt xem, thời gian đăng.
 * video = VideoCardDTO { id, title, thumbnailUrl, channelName, viewCount, durationSeconds, createdAt }.
 * horizontal: dạng ngang cho cột "Video liên quan".
 * Gợi ý cá nhân có thêm matchScore (cosine) và reasonTitle → nhãn "Phù hợp xx%" và dòng "Vì bạn đã xem …" (D14).
 */
export default function VideoCard({ video, horizontal = false }) {
  const to = `/watch?v=${encodeURIComponent(video.id)}`;
  const channel = video.channelName || 'Kênh ẩn danh';
  const meta = [formatViews(video.viewCount), timeAgo(video.createdAt)].filter(Boolean).join(' • ');
  const pct = matchPercent(video.matchScore);
  const badge = pct != null && (
    <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-accent/90 text-white text-[11px] font-bold shadow">
      <IconSparkles className="w-3 h-3" />Phù hợp {pct}%
    </span>
  );
  const reason = video.reasonTitle && (
    <p className="text-[12px] text-accent/90 mt-1 truncate" title={`Vì bạn đã xem ${video.reasonTitle}`}>
      Vì bạn đã xem <span className="font-semibold">{video.reasonTitle}</span>
    </p>
  );

  if (horizontal) {
    return (
      <Link to={to} className="group flex gap-3 rounded-lg p-1 -m-1 hover:bg-surface/70 transition-colors">
        <div className="relative w-40 shrink-0">
          <Thumbnail src={video.thumbnailUrl} title={video.title} duration={video.durationSeconds} rounded="rounded-lg" />
        </div>
        <div className="min-w-0 py-0.5">
          <h4 className="text-sm font-semibold leading-snug line-clamp-2 group-hover:text-white">{video.title}</h4>
          <p className="text-xs text-muted mt-1 truncate">{channel}</p>
          <p className="text-xs text-subtle mt-0.5">{meta}</p>
          {reason}
        </div>
      </Link>
    );
  }

  return (
    <Link to={to} className="group block">
      <div className="relative">
        <Thumbnail src={video.thumbnailUrl} title={video.title} duration={video.durationSeconds}
          className="ring-1 ring-white/5 group-hover:ring-white/15 transition" />
        {badge}
      </div>
      <div className="flex gap-3 mt-3">
        <Avatar name={channel} size={36} />
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-snug line-clamp-2 group-hover:text-white" title={video.title}>
            {video.title}
          </h3>
          <p className="text-[13px] text-muted mt-1 truncate hover:text-fg">{channel}</p>
          <p className="text-[13px] text-subtle">{meta}</p>
          {reason}
        </div>
      </div>
    </Link>
  );
}
