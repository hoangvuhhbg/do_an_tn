import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { errorMessage } from '../../api/client';
import { getMySubscriptions, unsubscribe } from '../../api/subscriptions';
import Avatar from '../../components/Avatar.jsx';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import { IconAlert, IconUsers } from '../../components/icons.jsx';
import { formatCompact } from '../../utils/format';

/** Kênh đã đăng ký (quyết định F2): danh sách + nút Hủy đăng ký. */
export default function SubscriptionList() {
  usePageTitle('Kênh đã đăng ký');
  const toast = useToast();
  const [channels, setChannels] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);

  const load = () => {
    setChannels(null); setError('');
    getMySubscriptions().then(setChannels).catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, []);

  async function onUnsubscribe(c) {
    setBusy(c.id);
    try {
      await unsubscribe(c.id);
      setChannels((list) => list.filter((x) => x.id !== c.id));
      toast.success(`Đã hủy đăng ký kênh “${c.name}”.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="page max-w-[900px]">
      <h1 className="page-title flex items-center gap-2.5"><IconUsers className="w-6 h-6 text-accent" />Kênh đã đăng ký</h1>
      <p className="page-subtitle mb-6">
        Video mới của các kênh này hiện ở mục “Từ các kênh bạn đăng ký” trên trang chủ và trong thông báo.
      </p>
      {error ? (
        <EmptyState icon={IconAlert} title="Không tải được danh sách" description={error}
          action={<Button variant="secondary" onClick={load}>Thử lại</Button>} />
      ) : channels === null ? (
        Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[76px] rounded-xl mb-3" />)
      ) : channels.length === 0 ? (
        <EmptyState icon={IconUsers} title="Bạn chưa đăng ký kênh nào"
          description="Mở một video và bấm “Đăng ký” cạnh tên kênh để theo dõi kênh đó."
          action={<Button to="/">Khám phá video</Button>} />
      ) : (
        <ul className="space-y-3" data-testid="subscription-list">
          {channels.map((c) => (
            <li key={c.id} className="card flex items-center gap-4 px-5 py-4">
              <Avatar name={c.name} size={44} />
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{c.name}</p>
                <p className="text-xs text-muted">{formatCompact(c.subscriberCount)} người đăng ký</p>
              </div>
              <Button variant="secondary" size="sm" loading={busy === c.id} onClick={() => onUnsubscribe(c)}>Hủy đăng ký</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
