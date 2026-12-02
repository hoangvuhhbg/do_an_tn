import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { getHistory, removeFromHistory } from '../../api/me';
import { errorMessage } from '../../api/client';
import ActivityRow, { ActivityRowSkeleton } from '../../components/ActivityRow.jsx';
import ActivityNote from '../../components/ActivityNote.jsx';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { IconAlert, IconClock, IconX } from '../../components/icons.jsx';
import { formatDuration, timeAgo } from '../../utils/format';

/** Nhóm theo ngày xem: Hôm nay, Hôm qua, 7 ngày qua, Cũ hơn. */
function groupOf(value) {
  const d = new Date(value);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((today - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (diffDays <= 0) return 'Hôm nay';
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays < 7) return '7 ngày qua';
  if (diffDays < 30) return '30 ngày qua';
  return 'Cũ hơn';
}

/**
 * Lịch sử xem (D15, bổ sung so với báo cáo): mỗi video một dòng, lần xem gần nhất trước.
 * Xóa khỏi lịch sử → gợi ý thay đổi (backend xóa cache gợi ý).
 */
export default function WatchHistory() {
  usePageTitle('Lịch sử xem');
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(null);

  const load = (p) => {
    if (p === 0) { setItems(null); setError(''); } else setLoadingMore(true);
    getHistory(p)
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
      setItems((list) => list.filter((x) => x.video.id !== item.video.id));
      toast.success(`Đã xóa “${item.video.title}” khỏi lịch sử xem. Gợi ý sẽ được cập nhật.`);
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
      <h1 className="page-title flex items-center gap-2.5"><IconClock className="w-6 h-6 text-accent" />Lịch sử xem</h1>
      <p className="page-subtitle mb-5">Những video bạn đã xem, mới nhất trước.</p>
      <ActivityNote>
        Mỗi video được tính theo tỉ lệ thời lượng bạn đã xem; video càng xem nhiều càng ảnh hưởng mạnh tới gợi ý.
        Xóa một video khỏi lịch sử nếu bạn không muốn nó ảnh hưởng tới đề xuất.
      </ActivityNote>

      <div className="mt-6">
        {error ? (
          <EmptyState icon={IconAlert} title="Không tải được lịch sử xem" description={error}
            action={<Button variant="secondary" onClick={() => load(0)}>Thử lại</Button>} />
        ) : items === null ? (
          Array.from({ length: 5 }, (_, i) => <ActivityRowSkeleton key={i} />)
        ) : items.length === 0 ? (
          <EmptyState icon={IconClock} title="Bạn chưa xem video nào"
            description="Các video bạn xem sẽ xuất hiện ở đây và giúp hệ thống gợi ý chính xác hơn."
            action={<Button to="/">Khám phá video</Button>} />
        ) : (
          <>
            {groups.map((g) => (
              <section key={g.title} className="mb-6">
                <h2 className="text-base font-semibold text-muted mb-2">{g.title}</h2>
                {g.items.map((it) => {
                  const dur = it.video.durationSeconds;
                  const progress = dur ? Math.min(it.watchDurationSeconds / dur, 1) : null;
                  return (
                    <ActivityRow key={it.video.id} video={it.video} progress={progress}
                      meta={`Xem ${timeAgo(it.watchedAt)} · ${it.completed ? 'Đã xem hết' : `Đã xem ${formatDuration(it.watchDurationSeconds)}${dur ? ` / ${formatDuration(dur)}` : ''}`}`}
                      action={(
                        <Button size="sm" variant="ghost" icon={IconX} loading={removing === it.video.id}
                          onClick={() => onRemove(it)} title="Xóa khỏi lịch sử xem">Xóa khỏi lịch sử</Button>
                      )} />
                  );
                })}
              </section>
            ))}
            {hasMore && (
              <div className="flex justify-center mt-4">
                <Button variant="secondary" loading={loadingMore} onClick={() => load(page + 1)}>Xem thêm</Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
