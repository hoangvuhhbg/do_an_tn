/** Khối giữ chỗ khi đang tải. */
export default function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} />;
}

/** Thẻ video giả lúc tải (dọc cho lưới, ngang cho danh sách liên quan). */
export function VideoCardSkeleton({ horizontal = false }) {
  if (horizontal) {
    return (
      <div className="flex gap-3">
        <Skeleton className="w-40 aspect-video rounded-lg shrink-0" />
        <div className="flex-1 space-y-2 py-1">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    );
  }
  return (
    <div>
      <Skeleton className="aspect-video rounded-xl" />
      <div className="flex gap-3 mt-3">
        <Skeleton className="w-9 h-9 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    </div>
  );
}
