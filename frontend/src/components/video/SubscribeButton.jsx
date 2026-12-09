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
      {formatCompact(channel.subscriberCount)} người đăng ký
    </span>
  );
  if (isOwn) return count;

  async function onClick() {
    if (!isAuthenticated) {
      toast.info('Đăng nhập để đăng ký kênh.', {
        action: { label: 'Đăng nhập ngay', onClick: () => navigate(`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`) },
      });
      return;
    }
    setBusy(true);
    try {
      const next = channel.subscribed ? await unsubscribe(channelId) : await subscribe(channelId);
      setChannel(next);
      toast.success(next.subscribed
        ? `Đã đăng ký kênh “${next.name}”. Video mới sẽ hiện ở trang chủ và trong thông báo.`
        : `Đã hủy đăng ký kênh “${next.name}”.`);
    } catch (e) {
      toast.error(errorMessage(e, { 400: 'Không thể tự đăng ký kênh của chính mình.', 404: 'Kênh không còn tồn tại.' }));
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
        {channel.subscribed ? 'Đã đăng ký' : 'Đăng ký'}
      </button>
      {count}
    </div>
  );
}
