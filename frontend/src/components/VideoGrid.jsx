import VideoCard from './VideoCard.jsx';
import { VideoCardSkeleton } from './Skeleton.jsx';

/** Lưới thẻ video: 4 cột, 5 cột khi màn hình rộng. loading thì hiện skeleton. */
export default function VideoGrid({ videos = [], loading = false, skeletonCount = 12 }) {
  return (
    <div className="grid grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-x-5 gap-y-9">
      {loading
        ? Array.from({ length: skeletonCount }, (_, i) => <VideoCardSkeleton key={i} />)
        : videos.map((v) => <VideoCard key={v.id} video={v} />)}
    </div>
  );
}
