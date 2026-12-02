import { Link } from 'react-router-dom';
import Avatar from './Avatar.jsx';
import Thumbnail from './Thumbnail.jsx';
import { formatViews, timeAgo } from '../utils/format';

/**
 * Thẻ video (VideoItem trong thiết kế): thumbnail + thời lượng, tiêu đề, tên kênh, lượt xem, thời gian đăng.
 * video = VideoCardDTO { id, title, thumbnailUrl, channelName, viewCount, durationSeconds, createdAt }.
 * horizontal: dạng ngang cho cột "Video liên quan".
 */
export default function VideoCard({ video, horizontal = false }) {
  const to = `/watch?v=${encodeURIComponent(video.id)}`;
  const channel = video.channelName || 'Kênh ẩn danh';
  const meta = [formatViews(video.viewCount), timeAgo(video.createdAt)].filter(Boolean).join(' • ');

  if (horizontal) {
    return (
      <Link to={to} className="group flex gap-3 rounded-lg p-1 -m-1 hover:bg-surface/70 transition-colors">
        <Thumbnail src={video.thumbnailUrl} title={video.title} duration={video.durationSeconds}
          className="w-40 shrink-0" rounded="rounded-lg" />
        <div className="min-w-0 py-0.5">
          <h4 className="text-sm font-semibold leading-snug line-clamp-2 group-hover:text-white">{video.title}</h4>
          <p className="text-xs text-muted mt-1 truncate">{channel}</p>
          <p className="text-xs text-subtle mt-0.5">{meta}</p>
        </div>
      </Link>
    );
  }

  return (
    <Link to={to} className="group block">
      <Thumbnail src={video.thumbnailUrl} title={video.title} duration={video.durationSeconds}
        className="ring-1 ring-white/5 group-hover:ring-white/15 transition" />
      <div className="flex gap-3 mt-3">
        <Avatar name={channel} size={36} />
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-snug line-clamp-2 group-hover:text-white" title={video.title}>
            {video.title}
          </h3>
          <p className="text-[13px] text-muted mt-1 truncate hover:text-fg">{channel}</p>
          <p className="text-[13px] text-subtle">{meta}</p>
        </div>
      </div>
    </Link>
  );
}
