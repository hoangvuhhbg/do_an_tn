import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { errorMessage } from '../../api/client';
import { getMySubscriptions, unsubscribe } from '../../api/subscriptions';
import Avatar from '../../components/Avatar.jsx';
import Button from '../../components/Button.jsx';
import ChannelLink from '../../components/ChannelLink.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import { IconAlert, IconUsers } from '../../components/icons.jsx';
import { formatCompact } from '../../utils/format';

/** Kênh đã đăng ký (quyết định F2): danh sách + nút Hủy đăng ký. */
export default function SubscriptionList() {
  usePageTitle('Subscriptions');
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
      toast.success(`Unsubscribed from “${c.name}”.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="page max-w-[900px]">
      <h1 className="page-title flex items-center gap-2.5"><IconUsers className="w-6 h-6 text-accent" />Subscriptions</h1>
      <p className="page-subtitle mb-6">
        New videos from these channels appear under “From your subscriptions” on the home page and in notifications.
      </p>
      {error ? (
        <EmptyState icon={IconAlert} title="Could not load the list" description={error}
          action={<Button variant="secondary" onClick={load}>Retry</Button>} />
      ) : channels === null ? (
        Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[76px] rounded-xl mb-3" />)
      ) : channels.length === 0 ? (
        <EmptyState icon={IconUsers} title="You haven't subscribed to any channels yet"
          description="Open a video and click “Subscribe” next to the channel name to follow it."
          action={<Button to="/">Explore videos</Button>} />
      ) : (
        <ul className="space-y-3" data-testid="subscription-list">
          {channels.map((c) => (
            <li key={c.id} className="card flex items-center gap-4 px-5 py-4">
              <div className="flex-1 min-w-0">
                <ChannelLink channelId={c.id} className="inline-flex items-center gap-4 max-w-full" linkClassName="group rounded-lg">
                  <Avatar name={c.name} size={44} />
                  <span className="min-w-0">
                    <span className="block font-semibold truncate group-hover:text-accent">{c.name}</span>
                    <span className="block text-xs text-muted">{formatCompact(c.subscriberCount)} {c.subscriberCount === 1 ? 'subscriber' : 'subscribers'}</span>
                  </span>
                </ChannelLink>
              </div>
              <Button variant="secondary" size="sm" loading={busy === c.id} onClick={() => onUnsubscribe(c)}>Unsubscribe</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
