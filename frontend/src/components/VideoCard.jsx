import { Link } from 'react-router-dom';
import Avatar from './Avatar.jsx';
import ChannelLink from './ChannelLink.jsx';
import Thumbnail from './Thumbnail.jsx';
import { formatViews, timeAgo } from '../utils/format';
import { matchPercent } from '../utils/match';
import { splitGenres, genreLabel } from '../utils/genres';
import { IconPlay, IconSparkles } from './icons.jsx';

/**
 * Thẻ video (VideoItem trong thiết kế): thumbnail + thời lượng, tiêu đề, tên kênh, lượt xem, thời gian đăng.
 * video = VideoCardDTO { id, title, thumbnailUrl, channelName, channelId, viewCount, durationSeconds, createdAt }.
 * horizontal: dạng ngang cho cột "Video liên quan".
 * Gợi ý cá nhân có thêm matchScore (cosine) và reasonTitle → nhãn "Phù hợp xx%" và dòng "Vì bạn đã xem …" (D14).
 *
 * Bấm vào đâu trên thẻ cũng mở video, trừ tên / avatar kênh (mở trang kênh). HTML không cho link lồng trong link,
 * nên thẻ là một div: link tiêu đề được kéo giãn phủ cả thẻ (after:inset-0), link kênh nổi lên trên (z-10).
 */
export default function VideoCard({ video, horizontal = false }) {
  const to = `/watch?v=${encodeURIComponent(video.id)}`;
  const channel = video.channelName || 'Unknown channel';
  const meta = [formatViews(video.viewCount), timeAgo(video.createdAt)].filter(Boolean).join(' • ');
  const pct = matchPercent(video.matchScore);
  const badge = pct != null && (
    <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand text-[#18181b] text-[11px] font-bold shadow">
      <IconSparkles className="w-3 h-3" />{pct}% match
    </span>
  );
  const chips = splitGenres(video.genre).slice(0, 2);
  const genreChips = chips.length > 0 && (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {chips.map((g) => (
        <span key={g} className="px-1.5 py-0.5 rounded bg-surface-2 border border-line text-[11px] text-muted leading-none">{genreLabel(g)}</span>
      ))}
    </div>
  );
  const reason = video.reasonTitle && (
    // Nổi lên trên lớp phủ để còn tooltip (dòng bị cắt ngắn); bấm vẫn mở video
    <Link to={to} tabIndex={-1} className="relative z-10 block text-[12px] text-accent mt-1 truncate"
      title={`Because you watched ${video.reasonTitle}`}>
      Because you watched <span className="font-semibold">{video.reasonTitle}</span>
    </Link>
  );
  const titleLink = (rounded) => (
    <Link to={to} className={`after:absolute after:inset-0 ${rounded}
      focus-visible:!outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent`}>
      {video.title}
    </Link>
  );

  if (horizontal) {
    return (
      <div className="group relative flex gap-3 rounded-lg p-1 -m-1 hover:bg-surface transition-colors">
        <div className="relative w-40 shrink-0 rounded-lg transition-all duration-300 group-hover:ring-2 group-hover:ring-brand">
          <Thumbnail src={video.thumbnailUrl} title={video.title} duration={video.durationSeconds} rounded="rounded-lg" />
        </div>
        <div className="min-w-0 py-0.5">
          <h4 className="text-sm font-semibold leading-snug line-clamp-2 group-hover:text-accent">{titleLink('after:rounded-lg')}</h4>
          {genreChips}
          <p className="text-xs text-muted mt-1 truncate">
            <ChannelLink channelId={video.channelId} linkClassName="relative z-10 hover:text-fg hover:underline">{channel}</ChannelLink>
          </p>
          <p className="text-xs text-subtle mt-0.5">{meta}</p>
          {reason}
        </div>
      </div>
    );
  }

  return (
    <div className="group relative">
      <div className="relative rounded-xl transition-all duration-300 ease-out
        group-hover:-translate-y-1 group-hover:shadow-lift">
        <Thumbnail src={video.thumbnailUrl} title={video.title} duration={video.durationSeconds}
          className="ring-1 ring-black/5 transition-all duration-300 group-hover:ring-2 group-hover:ring-brand" />
        {badge}
        <span className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <span className="grid place-items-center w-12 h-12 rounded-full bg-black/55 backdrop-blur-sm ring-1 ring-white/30
            scale-75 group-hover:scale-100 transition-transform duration-300">
            <IconPlay className="w-5 h-5 text-white translate-x-[1px]" />
          </span>
        </span>
      </div>
      <div className="flex gap-3 mt-3">
        {/* Cùng đích với tên kênh bên dưới nên bỏ khỏi thứ tự Tab */}
        <ChannelLink channelId={video.channelId} className="self-start shrink-0 flex"
          linkClassName="relative z-10 rounded-full" tabIndex={-1} aria-hidden="true">
          <Avatar name={channel} size={36} />
        </ChannelLink>
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold leading-snug line-clamp-2 group-hover:text-accent" title={video.title}>
            {titleLink('after:rounded-xl')}
          </h3>
          {genreChips}
          <p className="text-[13px] text-muted mt-1 truncate">
            <ChannelLink channelId={video.channelId} linkClassName="relative z-10 hover:text-fg hover:underline">{channel}</ChannelLink>
          </p>
          <p className="text-[13px] text-subtle">{meta}</p>
          {reason}
        </div>
      </div>
    </div>
  );
}
