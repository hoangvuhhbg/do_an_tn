import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getPopular, getRecommendations } from '../../api/recommendations';
import { getSubscriptionVideos } from '../../api/subscriptions';
import { errorMessage } from '../../api/client';
import VideoGrid from '../../components/VideoGrid.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Button from '../../components/Button.jsx';
import HeroBanner from '../../components/home/HeroBanner.jsx';
import GenreChips from '../../components/home/GenreChips.jsx';
import VideoRow from '../../components/home/VideoRow.jsx';
import { IconAlert, IconFire, IconLogin, IconSparkles, IconUsers } from '../../components/icons.jsx';
import { HOME_GENRES, HOME_GENRE_ROWS, genreLabel, splitGenres } from '../../utils/genres';

const HERO_COUNT = 5; // số phim trong băng chuyền đầu trang

/**
 * UserHome.jsx — trang chủ (thiết kế module gợi ý + playlist), bố cục kiểu nền tảng video:
 *   chip thể loại → băng chuyền 5 phim đầu (gợi ý / phổ biến) → lưới (bỏ phim đã có trong băng chuyền) "Đề xuất cho bạn" | "Video phổ biến"
 *   (outSectionTitle + recommendedVideoList) → hàng cuộn ngang "Phổ biến gần đây" và theo thể loại.
 * Chọn chip thể loại G: banner + lưới chỉ còn video thuộc G (gợi ý cá nhân lọc trên client, phổ biến lọc ở API).
 * btnLogin → banner mời đăng nhập cho khách.
 */
export default function UserHome() {
  usePageTitle('Trang chủ');
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const genre = params.get('genre') || '';
  const [data, setData] = useState(null);          // { source, videos } từ /recommendations
  const [genrePopular, setGenrePopular] = useState(null);
  const [rows, setRows] = useState({});             // key -> VideoCard[]
  const [subVideos, setSubVideos] = useState(null); // "Từ các kênh bạn đăng ký" (F4)
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  // Gợi ý / phổ biến chính (lấy 50 để còn đủ video khi lọc theo thể loại)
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

  // Video mới của các kênh đã đăng ký (chỉ khi đăng nhập; lỗi → ẩn mục)
  useEffect(() => {
    if (!user) { setSubVideos(null); return undefined; }
    let alive = true;
    getSubscriptionVideos(20).then((v) => alive && setSubVideos(v)).catch(() => alive && setSubVideos([]));
    return () => { alive = false; };
  }, [user?.userId]);

  const personalList = useMemo(() => {
    if (!data || data.source !== 'personal') return [];
    return genre ? data.videos.filter((v) => splitGenres(v.genre).includes(genre)) : data.videos.slice(0, 21);
  }, [data, genre]);
  // Hiện gợi ý cá nhân khi có; lọc thể loại mà gợi ý không có phim nào của thể loại đó → dùng phổ biến của thể loại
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
        <EmptyState icon={IconAlert} title="Không tải được danh sách video" description={error}
          action={<Button variant="secondary" onClick={() => setReload((r) => r + 1)}>Thử lại</Button>} />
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
            <p className="font-semibold">Nhận gợi ý video dành riêng cho bạn</p>
            <p className="text-sm text-muted mt-0.5">Đăng nhập để hệ thống học từ lịch sử xem và lượt thích của bạn.</p>
          </div>
          <Button to="/login" icon={IconLogin}>Đăng nhập</Button>
        </div>
      )}

      {/* Lưới chính */}
      <section className="mt-9">
        <div className="mb-5">
          <h2 className="page-title flex items-center gap-2.5">
            {personal ? <IconSparkles className="w-6 h-6 text-accent" /> : <IconFire className="w-6 h-6 text-accent" />}
            {personal ? 'Đề xuất cho bạn' : 'Video phổ biến'}{gLabel && <span className="text-muted font-semibold">· {gLabel}</span>}
          </h2>
          <p className="page-subtitle">
            {personal
              ? 'Dựa trên nội dung những video bạn đã xem và đã thích — % là mức độ giống với sở thích của bạn.'
              : 'Những video được xem và thích nhiều nhất trong 30 ngày qua.'}
          </p>
        </div>
        {gridVideos && gridVideos.length === 0 ? (
          <EmptyState title="Chưa có video nào" description="Chưa có video nào sẵn sàng để xem trong mục này." />
        ) : (
          <VideoGrid videos={gridVideos} loading={!gridVideos} skeletonCount={10} />
        )}
      </section>

      {/* Khi lọc thể loại và đang có gợi ý cá nhân: thêm lưới phổ biến của thể loại */}
      {popularBelow && popularBelow.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold flex items-center gap-2 mb-5"><IconFire className="w-5 h-5 text-accent" />Phổ biến · {gLabel}</h2>
          <VideoGrid videos={popularBelow} />
        </section>
      )}

      {/* Hàng cuộn ngang */}
      {!genre && (
        <div className="pb-6">
          {user && subVideos?.length > 0 && (
            <VideoRow title="Từ các kênh bạn đăng ký" icon={IconUsers}
              subtitle="Video mới nhất của các kênh bạn đã đăng ký" videos={subVideos} />
          )}
          {user && (
            <VideoRow title="Phổ biến gần đây" icon={IconFire} subtitle="Được cộng đồng xem và thích nhiều nhất 30 ngày qua"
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
