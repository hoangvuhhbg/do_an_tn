import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errorMessage } from '../../api/client';
import { getChannel, subscribe, unsubscribe } from '../../api/subscriptions';
import { IconCheck } from '../icons.jsx';
import { formatCompact } from '../../utils/format';

/**
 * Nút "Đăng ký / Đã đăng ký" kênh + số người đăng ký (quyết định F2). Tự tải trạng thái theo channelId.
 * Kênh của chính mình: chỉ hiện số người đăng ký. Khách bấm → mời đăng nhập.
 */
export default function SubscribeButton({ channelId }) {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [channel, setChannel] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (channelId == null) return undefined;
    let alive = true;
    setChannel(null);
    getChannel(channelId).then((c) => alive && setChannel(c)).catch(() => alive && setChannel(null));
    return () => { alive = false; };
  }, [channelId, user?.userId]);

  if (channelId == null || !channel) return null;
  const isOwn = user && Number(user.userId) === Number(channelId);
  const count = (
    <span className="text-xs text-muted" data-testid="subscriber-count">
      {formatCompact(channel.subscriberCount)} {channel.subscriberCount === 1 ? 'subscriber' : 'subscribers'}
    </span>
  );
  if (isOwn) return count;

  async function onClick() {
    if (!isAuthenticated) {
      toast.info('Sign in to subscribe.', {
        action: { label: 'Sign in now', onClick: () => navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`) },
      });
      return;
    }
    setBusy(true);
    try {
      const next = channel.subscribed ? await unsubscribe(channelId) : await subscribe(channelId);
      setChannel(next);
      toast.success(next.subscribed
        ? `Subscribed to “${next.name}”. New videos will appear on your home page and in notifications.`
        : `Unsubscribed from “${next.name}”.`);
    } catch (e) {
      toast.error(errorMessage(e, { 400: 'You cannot subscribe to your own channel.', 404: 'This channel no longer exists.' }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button onClick={onClick} disabled={busy} aria-pressed={channel.subscribed} data-testid="subscribe-button"
        className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-full text-sm font-semibold transition-colors disabled:opacity-60
          ${channel.subscribed ? 'bg-surface-2 text-fg hover:bg-surface-3 border border-line' : 'bg-accent text-white hover:bg-accent-hover'}`}>
        {channel.subscribed && <IconCheck className="w-4 h-4" />}
        {channel.subscribed ? 'Subscribed' : 'Subscribe'}
      </button>
      {count}
    </div>
  );
}
