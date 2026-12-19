import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import Button from '../Button.jsx';
import Skeleton from '../Skeleton.jsx';
import ChannelLink from '../ChannelLink.jsx';
import SaveToPlaylistModal from '../video/SaveToPlaylistModal.jsx';
import { IconBookmark, IconPlay, IconSparkles, IconFire } from '../icons.jsx';
import { formatDuration, formatViews, timeAgo } from '../../utils/format';
import { genreLabel, largeImage, splitGenres } from '../../utils/genres';
import { matchPercent } from '../../utils/match';

export const HERO_INTERVAL_MS = 7000;

/**
 * Băng chuyền nổi bật đầu trang chủ: tối đa 5 phim (gợi ý cá nhân hoặc phổ biến), tự chuyển sau 7 giây với hiệu ứng mờ dần.
 * Tạm dừng khi rê chuột vào banner. Thanh tiến độ là animation CSS 7s: hết animation → sang phim kế
 * (animation-play-state: paused khi hover nên thời gian dừng theo).
 * videos = VideoCard[] (có description); null → khung chờ. Mỗi phim tự quyết nhãn theo matchScore (có = gợi ý cá nhân).
 */
export default function HeroBanner({ videos }) {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [saveId, setSaveId] = useState(null);
  const n = videos?.length || 0;

  // Danh sách đổi (chọn thể loại, đăng nhập…) → về phim đầu
  const listKey = videos ? videos.map((v) => v.id).join(',') : '';
  useEffect(() => { setIndex(0); }, [listKey]);

  // Tải trước ảnh nền để chuyển không bị nháy
  useEffect(() => {
    (videos || []).forEach((v) => { if (v.thumbnailUrl) new Image().src = largeImage(v.thumbnailUrl); });
  }, [listKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!videos) return <Skeleton className="h-[440px] rounded-2xl" />;

  const go = (i) => setIndex(((i % n) + n) % n);
  // Phím ← → khi banner (hoặc phần tử bên trong) đang focus
  const onKey = (e) => {
    if (e.target !== e.currentTarget && e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
  };
  const onSave = (id) => {
    if (isAuthenticated) setSaveId(id);
    else toast.info('Sign in to save videos to a playlist.', {
      action: { label: 'Sign in now', onClick: () => navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`) },
    });
  };

  return (
    <section className="hero-carousel relative h-[440px] rounded-2xl overflow-clip border border-line/60 shadow-card animate-fade-in"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-roledescription="carousel"
      tabIndex={0} onKeyDown={onKey}>
      {videos.map((video, i) => {
        const active = i === index;
        const pct = matchPercent(video.matchScore);
        const personal = video.matchScore != null;
        const watchUrl = `/watch?v=${encodeURIComponent(video.id)}`;
        return (
          <div key={video.id} aria-hidden={!active}
            className={`absolute inset-0 transition-[opacity,visibility] duration-700 ease-in-out ${active ? 'opacity-100 visible' : 'opacity-0 invisible'}`}>
            {video.thumbnailUrl && (
              <img src={largeImage(video.thumbnailUrl)} alt=""
                className={`absolute inset-0 w-full h-full object-cover ${active ? 'animate-hero-zoom' : ''}`} />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F0C24] via-[#0F0C24]/85 to-[#0F0C24]/10" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F0C24]/90 via-transparent to-transparent" />

            <div className="relative h-full text-white flex flex-col justify-end py-10 pb-14 pl-[max(4.5%,calc(3.5%+12px))] pr-10 max-w-[700px]">
              <span className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-md bg-accent text-white text-xs font-bold uppercase tracking-wider">
                {personal ? <IconSparkles className="w-3.5 h-3.5" /> : <IconFire className="w-3.5 h-3.5" />}
                {personal ? 'Top pick for you' : 'Most popular in the last 30 days'}
              </span>
              <Link to={watchUrl}><h1 className="mt-4 text-[44px] leading-[1.05] font-extrabold tracking-tight hover:text-brand drop-shadow-lg">{video.title}</h1></Link>
              <div className="mt-3 flex items-center flex-wrap gap-x-3 gap-y-1 text-sm text-white/80">
                {pct != null && <span className="font-bold text-brand">{pct}% match</span>}
                <ChannelLink channelId={video.channelId} linkClassName="hover:text-white hover:underline">{video.channelName}</ChannelLink>
                <span className="text-white/50">•</span><span>{formatViews(video.viewCount)}</span>
                <span className="text-white/50">•</span><span>{timeAgo(video.createdAt)}</span>
                {video.durationSeconds > 0 && (<><span className="text-white/50">•</span><span>{formatDuration(video.durationSeconds)}</span></>)}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {splitGenres(video.genre).map((g) => (
                  <span key={g} className="px-2 py-0.5 rounded border border-white/20 bg-white/5 text-xs text-white/90">{genreLabel(g)}</span>
                ))}
              </div>
              {video.description && <p className="mt-4 text-[15px] text-white/80 leading-relaxed line-clamp-3">{video.description}</p>}
              {video.reasonTitle && (
                <p className="mt-3 text-sm text-white/70">Because you watched <span className="font-semibold text-white">{video.reasonTitle}</span></p>
              )}
              <div className="mt-6 flex gap-3">
                <Button size="lg" icon={IconPlay} to={watchUrl} className="!bg-white !text-fg hover:!bg-brand !shadow-none">Watch now</Button>
                <Button size="lg" variant="secondary" icon={IconBookmark} onClick={() => onSave(video.id)} className="!bg-white/10 !text-white !border-white/30 hover:!bg-white/20 backdrop-blur">Save</Button>
              </div>
            </div>
          </div>
        );
      })}

      {n > 1 && (
        <>
          {/* Dải bấm vô hình: trái 3,5%, phải 7% chiều rộng; nội dung lề trái 4,5% (tối thiểu cách dải trái 12px).
             Dải chỉ dùng chuột (tabIndex -1, không viền focus); bàn phím dùng ← → trên banner, viền focus quanh cả banner */}
          <button type="button" onClick={() => go(index - 1)} aria-label="Previous movie" tabIndex={-1}
            className="group absolute inset-y-0 left-0 w-[3.5%] z-10 cursor-pointer outline-none focus:outline-none focus-visible:outline-none">
            <span className="absolute inset-0 bg-gradient-to-r from-black/45 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
          </button>
          <button type="button" onClick={() => go(index + 1)} aria-label="Next movie" tabIndex={-1}
            className="group absolute inset-y-0 right-0 w-[7%] z-10 cursor-pointer outline-none focus:outline-none focus-visible:outline-none">
            <span className="absolute inset-0 bg-gradient-to-l from-black/45 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
          </button>
          <div className="absolute right-6 bottom-5 z-20 flex items-center gap-2">
            {videos.map((v, i) => (
              <button key={v.id} type="button" onClick={() => go(i)} aria-label={`Select movie ${i + 1}: ${v.title}`} title={v.title}
                className={`h-2 rounded-full transition-all duration-300 ${i === index ? 'w-7 bg-brand' : 'w-2 bg-white/40 hover:bg-white/70'}`} />
            ))}
          </div>
          {/* Thanh tiến độ: key đổi theo phim → chạy lại từ 0; hết 7 giây thì sang phim kế */}
          <div className="absolute left-0 right-0 bottom-0 h-1 bg-white/15">
            <div key={`${listKey}-${index}`} className="h-full bg-brand origin-left"
              style={{ animation: `hero-progress ${HERO_INTERVAL_MS}ms linear forwards`, animationPlayState: paused ? 'paused' : 'running' }}
              onAnimationEnd={() => go(index + 1)} />
          </div>
        </>
      )}
      <SaveToPlaylistModal open={saveId != null} onClose={() => setSaveId(null)} videoId={saveId || ''} />
    </section>
  );
}
