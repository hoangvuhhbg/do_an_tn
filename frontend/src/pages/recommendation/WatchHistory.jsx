import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { getHistory, removeFromHistory } from '../../api/me';
import { updateLocalVideoProgress, waitForPendingProgressSave } from '../../utils/watchProgress.js';
import { errorMessage } from '../../api/client';
import ActivityRow, { ActivityRowSkeleton } from '../../components/ActivityRow.jsx';
import ActivityNote from '../../components/ActivityNote.jsx';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { IconAlert, IconClock, IconX } from '../../components/icons.jsx';
import { timeAgo } from '../../utils/format';

/** Nhóm theo ngày xem: Hôm nay, Hôm qua, 7 ngày qua, Cũ hơn. */
function groupOf(value) {
  const d = new Date(value);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((today - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return 'Last 7 days';
  if (diffDays < 30) return 'Last 30 days';
  return 'Older';
}

/**
 * Lịch sử xem, mỗi video một dòng, mới xem đứng trước.
 * Xóa một video khỏi đây thì gợi ý cũng thay đổi.
 */
export default function WatchHistory() {
  usePageTitle('Watch history');
  const toast = useToast();
  const { user } = useAuth();
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(null);

  const load = (p) => {
    if (p === 0) { setItems(null); setError(''); } else setLoadingMore(true);
    const ready = p === 0 ? waitForPendingProgressSave() : Promise.resolve();
    ready
      .then(() => getHistory(p))
      .then((d) => {
        setItems((old) => (p === 0 ? d.items : [...(old || []), ...d.items]));
        setHasMore(d.hasMore);
        setPage(p);
      })
      .catch((e) => (p === 0 ? setError(errorMessage(e)) : toast.error(errorMessage(e))))
      .finally(() => setLoadingMore(false));
  };
  useEffect(() => load(0), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function onRemove(item) {
    setRemoving(item.video.id);
    try {
      await removeFromHistory(item.video.id);
      updateLocalVideoProgress(user?.userId, item.video.id, 0);
      setItems((list) => list.filter((x) => x.video.id !== item.video.id));
      toast.success(`Removed “${item.video.title}” from watch history. Recommendations will be updated.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRemoving(null);
    }
  }

  const groups = [];
  for (const it of items || []) {
    const g = groupOf(it.watchedAt);
    if (!groups.length || groups[groups.length - 1].title !== g) groups.push({ title: g, items: [] });
    groups[groups.length - 1].items.push(it);
  }

  return (
    <div className="page max-w-[1100px]">
      <h1 className="page-title flex items-center gap-2.5"><IconClock className="w-6 h-6 text-accent" />Watch history</h1>
      <p className="page-subtitle mb-5">Videos you have watched, newest first.</p>
      <ActivityNote>
        Each video counts by the share of it you watched; the more you watch, the stronger its effect on recommendations.
        Remove a video from history if you don't want it to affect suggestions.
      </ActivityNote>

      <div className="mt-6">
        {error ? (
          <EmptyState icon={IconAlert} title="Could not load watch history" description={error}
            action={<Button variant="secondary" onClick={() => load(0)}>Retry</Button>} />
        ) : items === null ? (
          Array.from({ length: 5 }, (_, i) => <ActivityRowSkeleton key={i} />)
        ) : items.length === 0 ? (
          <EmptyState icon={IconClock} title="You haven't watched any videos yet"
            description="Videos you watch will appear here and improve your recommendations."
            action={<Button to="/">Explore videos</Button>} />
        ) : (
          <>
            {groups.map((g) => (
              <section key={g.title} className="mb-6">
                <h2 className="text-base font-semibold text-muted mb-2">{g.title}</h2>
                {g.items.map((it) => {
                  const dur = it.video.durationSeconds;
                  const pos = it.positionSeconds || 0;
                  const progress = dur && pos > 0 ? Math.min(pos / dur, 1) : null;
                  return (
                    <ActivityRow key={it.video.id} video={it.video} progress={progress}
                      meta={`Watched ${timeAgo(it.watchedAt)}${it.completed ? ' · Finished' : ''}`}
                      action={(
                        <Button size="sm" variant="ghost" icon={IconX} loading={removing === it.video.id}
                          onClick={() => onRemove(it)} title="Remove from watch history">Remove from history</Button>
                      )} />
                  );
                })}
              </section>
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
