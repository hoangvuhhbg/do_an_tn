import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { getLikedVideos } from '../../api/me';
import { toggleLike } from '../../api/videos';
import { errorMessage } from '../../api/client';
import ActivityRow, { ActivityRowSkeleton } from '../../components/ActivityRow.jsx';
import ActivityNote from '../../components/ActivityNote.jsx';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { IconAlert, IconThumbUp } from '../../components/icons.jsx';
import { timeAgo } from '../../utils/format';

/** Video đã thích (D15, bổ sung so với báo cáo). Bỏ thích dùng lại API toggle của module gợi ý. */
export default function LikedVideos() {
  usePageTitle('Liked videos');
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);

  const load = (p) => {
    if (p === 0) { setItems(null); setError(''); } else setLoadingMore(true);
    getLikedVideos(p)
      .then((d) => {
        setItems((old) => (p === 0 ? d.items : [...(old || []), ...d.items]));
        setHasMore(d.hasMore);
        setPage(p);
      })
      .catch((e) => (p === 0 ? setError(errorMessage(e)) : toast.error(errorMessage(e))))
      .finally(() => setLoadingMore(false));
  };
  useEffect(() => load(0), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function onUnlike(item) {
    setBusy(item.video.id);
    try {
      const res = await toggleLike(item.video.id);
      if (!res.liked) {
        setItems((list) => list.filter((x) => x.video.id !== item.video.id));
        toast.success(`Removed “${item.video.title}” from liked videos.`);
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="page max-w-[1100px]">
      <h1 className="page-title flex items-center gap-2.5"><IconThumbUp className="w-6 h-6 text-accent" />Liked videos</h1>
      <p className="page-subtitle mb-5">{items ? `${items.length}${hasMore ? '+' : ''} ${items.length === 1 && !hasMore ? 'video' : 'videos'}` : 'Loading…'}, most recently liked first.</p>
      <ActivityNote>Each like gives that video extra weight (α = 0.5) when computing your interests.</ActivityNote>

      <div className="mt-6">
        {error ? (
          <EmptyState icon={IconAlert} title="Could not load the list" description={error}
            action={<Button variant="secondary" onClick={() => load(0)}>Retry</Button>} />
        ) : items === null ? (
          Array.from({ length: 5 }, (_, i) => <ActivityRowSkeleton key={i} />)
        ) : items.length === 0 ? (
          <EmptyState icon={IconThumbUp} title="You haven't liked any videos yet"
            description="Click “Like” while watching to keep videos here and get better recommendations."
            action={<Button to="/">Explore videos</Button>} />
        ) : (
          <>
            {items.map((it) => (
              <ActivityRow key={it.video.id} video={it.video} meta={`Liked ${timeAgo(it.likedAt)}`}
                action={(
                  <Button size="sm" variant="ghost" icon={IconThumbUp} loading={busy === it.video.id}
                    onClick={() => onUnlike(it)}>Unlike</Button>
                )} />
            ))}
            {hasMore && (
              <div className="flex justify-center mt-4">
                <Button variant="secondary" loading={loadingMore} onClick={() => load(page + 1)}>Load more</Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
