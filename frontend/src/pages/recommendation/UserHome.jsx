import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getPopular, getRecommendations } from '../../api/recommendations';
import { getSubscriptionVideos } from '../../api/subscriptions';
import { getHistory } from '../../api/me';
import { waitForPendingProgressSave } from '../../utils/watchProgress.js';
import { errorMessage } from '../../api/client';
import VideoGrid from '../../components/VideoGrid.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Button from '../../components/Button.jsx';
import HeroBanner from '../../components/home/HeroBanner.jsx';
import GenreChips from '../../components/home/GenreChips.jsx';
import VideoRow from '../../components/home/VideoRow.jsx';
import { IconAlert, IconClock, IconFire, IconLogin, IconSparkles, IconUsers } from '../../components/icons.jsx';
import { HOME_GENRES, HOME_GENRE_ROWS, genreLabel, splitGenres } from '../../utils/genres';

const HERO_COUNT = 5; // số phim trong băng chuyền đầu trang

/**
 * Trang chủ, từ trên xuống: chip thể loại, băng chuyền 5 phim, lưới đề xuất (hoặc video phổ biến),
 * rồi các hàng cuộn ngang. Chọn một thể loại thì banner và lưới chỉ còn phim thể loại đó.
 * Khách thấy thêm lời mời đăng nhập.
 */
export default function UserHome() {
  usePageTitle('Home');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const genre = params.get('genre') || '';
  const [data, setData] = useState(null);          // { source, videos } từ /recommendations
  const [genrePopular, setGenrePopular] = useState(null);
  const [rows, setRows] = useState({});             // key -> VideoCard[]
  const [subVideos, setSubVideos] = useState(null); // "Từ các kênh bạn đăng ký"
  const [historyVideos, setHistoryVideos] = useState(null); // "Lịch sử xem"
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  // Lấy 50 để lọc theo thể loại vẫn còn đủ video
  useEffect(() => {
    let alive = true;
    setData(null); setError('');
    getRecommendations(50)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(errorMessage(e)));
    return () => { alive = false; };
  }, [user?.userId, reload]);

  // Phổ biến trong thể loại đang chọn
  useEffect(() => {
    if (!genre) { setGenrePopular(null); return undefined; }
    let alive = true;
    setGenrePopular(null);
    getPopular(genre, 24).then((v) => alive && setGenrePopular(v)).catch(() => alive && setGenrePopular([]));
    return () => { alive = false; };
  }, [genre]);

  // Các hàng cuộn ngang (chỉ ở "Tất cả")
  useEffect(() => {
    if (genre) return undefined;
    let alive = true;
    const keys = [...(user ? ['recent'] : []), ...HOME_GENRE_ROWS];
    setRows({});
    keys.forEach((k) => {
      getPopular(k === 'recent' ? '' : k, 20)
        .then((v) => alive && setRows((r) => ({ ...r, [k]: v })))
        .catch(() => alive && setRows((r) => ({ ...r, [k]: [] })));
    });
    return () => { alive = false; };
  }, [genre, user?.userId]);

  // Video mới của các kênh đã đăng ký (chỉ khi đăng nhập; lỗi thì ẩn mục)
  useEffect(() => {
    if (!user) { setSubVideos(null); return undefined; }
    let alive = true;
    getSubscriptionVideos(20).then((v) => alive && setSubVideos(v)).catch(() => alive && setSubVideos([]));
    return () => { alive = false; };
  }, [user?.userId]);

  // Lịch sử xem gần đây (chỉ khi đăng nhập, đợi lần lưu tiến độ cuối xong)
  useEffect(() => {
    if (!user) { setHistoryVideos(null); return undefined; }
    let alive = true;
    waitForPendingProgressSave()
      .then(() => getHistory(0, 12))
      .then((res) => {
        if (!alive) return;
        const list = (res?.items || []).map((it) => {
          const dur = it.video?.durationSeconds;
          const pos = it.positionSeconds || 0;
          const progress = dur > 0 ? Math.min(1, pos / dur) : (it.completed ? 1 : 0);
          return { ...it.video, _progress: progress };
        });
        setHistoryVideos(list);
      })
      .catch(() => alive && setHistoryVideos([]));
    return () => { alive = false; };
  }, [user?.userId]);

  const personalList = useMemo(() => {
    if (!data || data.source !== 'personal') return [];
    return genre ? data.videos.filter((v) => splitGenres(v.genre).includes(genre)) : data.videos.slice(0, 21);
  }, [data, genre]);
  // Lọc thể loại mà gợi ý cá nhân không còn phim nào thì lấy phim phổ biến của thể loại đó
  const personal = personalList.length > 0;
  const mainList = !data ? null
    : personal ? personalList
      : genre ? genrePopular : data.videos.slice(0, 21);

  const heroList = mainList ? mainList.slice(0, HERO_COUNT) : null;
  const heroIds = new Set((heroList || []).map((v) => v.id));
  const gridVideos = mainList?.filter((v) => !heroIds.has(v.id));
  const popularBelow = genre && personal ? genrePopular?.filter((v) => !heroIds.has(v.id)) : null;
  const gLabel = genre ? genreLabel(genre) : '';
  const setGenre = (g) => setParams(g ? { genre: g } : {}, { replace: false });

  if (error) {
    return (
      <div className="page">
        <EmptyState icon={IconAlert} title="Could not load videos" description={error}
          action={<Button variant="secondary" onClick={() => setReload((r) => r + 1)}>Retry</Button>} />
      </div>
    );
  }

  return (
    <div className="page pt-0">
      <GenreChips genres={HOME_GENRES} value={genre} onChange={setGenre} />

      <div className="mt-5">
        {heroList == null ? <HeroBanner videos={null} />
          : heroList.length > 0 ? <HeroBanner videos={heroList} />
            : null}
      </div>

      {!user && (
        <div className="mt-6 flex items-center justify-between gap-6 rounded-2xl border border-line bg-gradient-to-r from-accent/20 via-surface to-surface px-7 py-4">
          <div>
            <p className="font-semibold">Get recommendations made for you</p>
            <p className="text-sm text-muted mt-0.5">Sign in so we can learn from your watch history and likes.</p>
          </div>
          <Button to="/login" icon={IconLogin}>Sign in</Button>
        </div>
      )}

      {/* Lưới chính */}
      <section className="mt-9">
        <div className="mb-5">
          <h2 className="page-title flex items-center gap-2.5">
            {personal ? <IconSparkles className="w-6 h-6 text-accent" /> : <IconFire className="w-6 h-6 text-accent" />}
            {personal ? 'Recommended for you' : 'Popular videos'}{gLabel && <span className="text-muted font-semibold">· {gLabel}</span>}
          </h2>
          <p className="page-subtitle">
            {personal
              ? 'Based on the content of videos you watched and liked — the % shows how close each is to your taste.'
              : 'The most watched and liked videos in the last 30 days.'}
          </p>
        </div>
        {gridVideos && gridVideos.length === 0 ? (
          <EmptyState title="No videos yet" description="There are no videos ready to watch in this section." />
        ) : (
          <VideoGrid videos={gridVideos} loading={!gridVideos} skeletonCount={10} />
        )}
      </section>

      {/* Khi lọc thể loại và đang có gợi ý cá nhân: thêm lưới phổ biến của thể loại */}
      {popularBelow && popularBelow.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold flex items-center gap-2 mb-5"><IconFire className="w-5 h-5 text-accent" />Popular · {gLabel}</h2>
          <VideoGrid videos={popularBelow} />
        </section>
      )}

      {/* Hàng cuộn ngang */}
      {!genre && (
        <div className="pb-6">
          {user && historyVideos?.length > 0 && (
            <VideoRow title="Watch history" icon={IconClock}
              subtitle="Pick up where you left off" videos={historyVideos}
              onSeeAll={() => navigate('/history')} />
          )}
          {user && subVideos?.length > 0 && (
            <VideoRow title="From your subscriptions" icon={IconUsers}
              subtitle="Latest videos from channels you subscribe to" videos={subVideos} />
          )}
          {user && (
            <VideoRow title="Trending now" icon={IconFire} subtitle="Most watched and liked by the community in the last 30 days"
              videos={rows.recent ?? null} />
          )}
          {HOME_GENRE_ROWS.map((g) => (
            <VideoRow key={g} title={genreLabel(g)} videos={rows[g] ?? null} onSeeAll={() => setGenre(g)} />
          ))}
        </div>
      )}
    </div>
  );
}
