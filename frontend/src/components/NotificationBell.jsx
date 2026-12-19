import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getNotifications, getUnreadCount, markAllNotificationsRead, markNotificationRead,
} from '../api/notifications';
import Thumbnail from './Thumbnail.jsx';
import Spinner from './Spinner.jsx';
import { IconBell } from './icons.jsx';
import { timeAgo } from '../utils/format';

const POLL_MS = 30000;

/**
 * Chuông thông báo trên thanh trên (quyết định F5): số chưa đọc được hỏi lại mỗi 30 giây và khi quay lại tab;
 * bấm mở danh sách 10 thông báo mới nhất. Bấm một thông báo → đánh dấu đã đọc + mở trang xem video.
 */
export default function NotificationBell() {
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const ref = useRef(null);

  const refreshCount = useCallback(() => {
    getUnreadCount().then(setUnread).catch(() => {});
  }, []);

  useEffect(() => {
    refreshCount();
    const t = setInterval(refreshCount, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refreshCount();
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
  }, [refreshCount]);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      setItems(null);
      getNotifications(0, 10).then((d) => setItems(d.items)).catch(() => setItems([]));
      refreshCount();
    }
  }

  async function onOpenItem(n) {
    setOpen(false);
    if (!n.read) {
      setUnread((c) => Math.max(0, c - 1));
      markNotificationRead(n.id).catch(() => {});
    }
    navigate(`/watch?v=${encodeURIComponent(n.videoId)}`);
  }

  async function onReadAll() {
    await markAllNotificationsRead().catch(() => {});
    setItems((list) => list?.map((n) => ({ ...n, read: true })));
    setUnread(0);
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        data-testid="notification-bell"
        className="relative p-2 rounded-full text-muted hover:text-fg hover:bg-surface-2 focus-visible:shadow-glow">
        <IconBell className="w-6 h-6" />
        {unread > 0 && (
          <span data-testid="notification-badge"
            className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[11px] font-bold leading-[18px] text-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[400px] card shadow-pop animate-slide-up overflow-hidden" data-testid="notification-panel">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <p className="font-semibold">Notifications</p>
            {items?.some((n) => !n.read) && (
              <button onClick={onReadAll} className="text-xs font-semibold text-accent hover:underline">Mark all as read</button>
            )}
          </div>
          <div className="max-h-[440px] overflow-y-auto">
            {items === null ? (
              <div className="py-10 grid place-items-center"><Spinner className="w-6 h-6" /></div>
            ) : items.length === 0 ? (
              <div className="py-10 px-6 text-center">
                <IconBell className="w-8 h-8 mx-auto text-subtle" />
                <p className="mt-2 text-sm font-semibold">No notifications yet</p>
                <p className="text-xs text-muted mt-1">Subscribe to channels to be notified when they post new videos.</p>
              </div>
            ) : (
              items.map((n) => (
                <button key={n.id} onClick={() => onOpenItem(n)} data-testid="notification-item"
                  className={`w-full flex gap-3 px-4 py-3 text-left hover:bg-surface-2 ${n.read ? '' : 'bg-accent-soft/60'}`}>
                  <span className={`mt-2 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-accent'}`} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm leading-snug line-clamp-3">
                      {n.type === 'VIDEO_READY' ? (
                        <>Your video <b>“{n.videoTitle}”</b> has finished processing and is ready to play.</>
                      ) : (
                        <><b>{n.channelName}</b> posted a new video: {n.videoTitle}</>
                      )}
                    </span>
                    <span className="block text-xs text-muted mt-1">{timeAgo(n.createdAt)}</span>
                  </span>
                  <Thumbnail src={n.thumbnailUrl} title={n.videoTitle} className="w-24 shrink-0" rounded="rounded-lg" />
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
