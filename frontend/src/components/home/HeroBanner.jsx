import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getVideo } from '../../api/videos';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Button from '../Button.jsx';
import Skeleton from '../Skeleton.jsx';
import SaveToPlaylistModal from '../video/SaveToPlaylistModal.jsx';
import { IconBookmark, IconPlay, IconSparkles, IconFire } from '../icons.jsx';
import { formatDuration, formatViews, timeAgo } from '../../utils/format';
import { genreLabel, largeImage, splitGenres } from '../../utils/genres';
import { matchPercent } from '../../utils/match';

/**
 * Banner nổi bật đầu trang chủ: video gợi ý số 1 (khách: phổ biến số 1).
 * video = VideoCard; mô tả lấy thêm từ GET /videos/watch.
 */
export default function HeroBanner({ video, personal }) {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [description, setDescription] = useState(null);
  const [saveOpen, setSaveOpen] = useState(false);

  useEffect(() => {
    if (!video) return undefined;
    let alive = true;
    setDescription(null);
    getVideo(video.id).then((d) => alive && setDescription(d.video?.description || '')).catch(() => alive && setDescription(''));
    return () => { alive = false; };
  }, [video?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!video) return <Skeleton className="h-[440px] rounded-2xl" />;

  const pct = matchPercent(video.matchScore);
  const watchUrl = `/watch?v=${encodeURIComponent(video.id)}`;
  const onSave = () => {
    if (isAuthenticated) setSaveOpen(true);
    else toast.info('Đăng nhập để lưu video vào danh sách phát.', {
      action: { label: 'Đăng nhập ngay', onClick: () => navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`) },
    });
  };

  return (
    <section className="relative h-[440px] rounded-2xl overflow-hidden border border-line/60 shadow-card animate-fade-in">
      {video.thumbnailUrl && (
        <img src={largeImage(video.thumbnailUrl)} alt="" className="absolute inset-0 w-full h-full object-cover animate-hero-zoom" />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/85 to-bg/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-bg/90 via-transparent to-transparent" />

      <div className="relative h-full flex flex-col justify-end p-10 max-w-[640px]">
        <span className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-md bg-accent text-white text-xs font-bold uppercase tracking-wider">
          {personal ? <IconSparkles className="w-3.5 h-3.5" /> : <IconFire className="w-3.5 h-3.5" />}
          {personal ? 'Đề xuất hàng đầu cho bạn' : 'Phổ biến nhất 30 ngày qua'}
        </span>
        <Link to={watchUrl}><h1 className="mt-4 text-[44px] leading-[1.05] font-extrabold tracking-tight hover:text-white drop-shadow-lg">{video.title}</h1></Link>
        <div className="mt-3 flex items-center flex-wrap gap-x-3 gap-y-1 text-sm text-fg/80">
          {pct != null && <span className="font-bold text-green-400">Phù hợp {pct}%</span>}
          <span>{video.channelName}</span>
          <span className="text-subtle">•</span><span>{formatViews(video.viewCount)}</span>
          <span className="text-subtle">•</span><span>{timeAgo(video.createdAt)}</span>
          {video.durationSeconds > 0 && (<><span className="text-subtle">•</span><span>{formatDuration(video.durationSeconds)}</span></>)}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {splitGenres(video.genre).map((g) => (
            <span key={g} className="px-2 py-0.5 rounded border border-white/20 bg-white/5 text-xs text-fg/90">{genreLabel(g)}</span>
          ))}
        </div>
        {description === null
          ? <div className="mt-4 space-y-2"><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-4/5" /></div>
          : description && <p className="mt-4 text-[15px] text-fg/80 leading-relaxed line-clamp-3">{description}</p>}
        {video.reasonTitle && (
          <p className="mt-3 text-sm text-fg/70">Vì bạn đã xem <span className="font-semibold text-fg">{video.reasonTitle}</span></p>
        )}
        <div className="mt-6 flex gap-3">
          <Button size="lg" icon={IconPlay} to={watchUrl} className="!bg-fg !text-bg hover:!bg-white !shadow-none">Xem ngay</Button>
          <Button size="lg" variant="secondary" icon={IconBookmark} onClick={onSave} className="!bg-white/10 !border-white/20 hover:!bg-white/20 backdrop-blur">Lưu</Button>
        </div>
      </div>
      <SaveToPlaylistModal open={saveOpen} onClose={() => setSaveOpen(false)} videoId={video.id} />
    </section>
  );
}
