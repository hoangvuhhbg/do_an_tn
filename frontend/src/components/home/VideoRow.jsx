import VideoCard from '../VideoCard.jsx';
import { VideoCardSkeleton } from '../Skeleton.jsx';
import { IconChevronRight } from '../icons.jsx';
import ScrollRow from '../ScrollRow.jsx';

/** Hàng video cuộn ngang có nút mũi tên trái/phải (kiểu Netflix). videos = null → đang tải. */
export default function VideoRow({ title, icon: Icon, subtitle, videos, onSeeAll }) {
  if (videos && videos.length === 0) return null;
  return (
    <section className="mt-10">
      <div className="flex items-end justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">{Icon && <Icon className="w-5 h-5 text-accent" />}{title}</h2>
          {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
        </div>
        {onSeeAll && (
          <button onClick={onSeeAll} className="text-sm font-semibold text-muted hover:text-fg inline-flex items-center gap-1">
            Xem tất cả <IconChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
      <ScrollRow arrowTop="84px" deps={[videos]} testId="video-row"
        className="gap-5 scroll-smooth snap-x pb-2">
        {(videos || Array.from({ length: 6 }, () => null)).map((v, i) => (
          <div key={v?.id || i} className="w-[300px] shrink-0 snap-start">
            {v ? <VideoCard video={v} /> : <VideoCardSkeleton />}
          </div>
        ))}
      </ScrollRow>
    </section>
  );
}
