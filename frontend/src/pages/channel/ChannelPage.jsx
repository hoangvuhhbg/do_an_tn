import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { useToast } from '../../context/ToastContext.jsx';
import { errorMessage } from '../../api/client';
import { getChannel } from '../../api/subscriptions';
import { getChannelVideos } from '../../api/videos';
import Avatar from '../../components/Avatar.jsx';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import VideoGrid from '../../components/VideoGrid.jsx';
import SubscribeButton from '../../components/video/SubscribeButton.jsx';
import { IconAlert, IconUsers, IconVideo } from '../../components/icons.jsx';

/**
 * Trang kênh /channel/:id (quyết định mục I): thông tin kênh (user-service) + video của kênh,
 * mới nhất trước (videoservice), bấm "Load more" để xem thêm.
 */
export default function ChannelPage() {
  const { id } = useParams();
  // key={id}: chuyển sang kênh khác thì tạo lại từ đầu, không lẫn dữ liệu của kênh cũ
  return <Channel key={id} channelId={id} />;
}

function Channel({ channelId }) {
  const toast = useToast();
  const validId = /^\d+$/.test(channelId);
  const [channel, setChannel] = useState(null);
  const [videos, setVideos] = useState(null);     // null = đang tải
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notFound, setNotFound] = useState(!validId);
  const [error, setError] = useState('');
  usePageTitle(channel?.name || 'Channel');

  const load = () => {
    if (!validId) return;
    setError('');
    Promise.all([getChannel(channelId), getChannelVideos(channelId)])
      .then(([c, d]) => {
        setChannel(c);
        setVideos(d.items);
        setHasMore(d.hasMore);
        setPage(0);
      })
      .catch((e) => (e.response?.status === 404 ? setNotFound(true) : setError(errorMessage(e))));
  };
  useEffect(() => load(), []); // eslint-disable-line react-hooks/exhaustive-deps

  function loadMore() {
    setLoadingMore(true);
    getChannelVideos(channelId, page + 1)
      .then((d) => {
        // Kênh vừa đăng thêm video thì trang sau bị lệch: bỏ video đã có
        setVideos((old) => [...old, ...d.items.filter((v) => !old.some((o) => o.id === v.id))]);
        setHasMore(d.hasMore);
        setPage(page + 1);
      })
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => setLoadingMore(false));
  }

  if (notFound) {
    return (
      <div className="page">
        <EmptyState icon={IconUsers} title="Channel not found" description="This channel does not exist."
          action={<Button to="/">Explore videos</Button>} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="page">
        <EmptyState icon={IconAlert} title="Could not load the channel" description={error}
          action={<Button variant="secondary" onClick={load}>Retry</Button>} />
      </div>
    );
  }

  return (
    <div className="page">
      {channel ? (
        <header className="card flex items-center gap-5 px-6 py-5" data-testid="channel-header">
          <Avatar name={channel.name} size={96} />
          <div className="min-w-0">
            <h1 className="page-title truncate">{channel.name}</h1>
            <div className="mt-3"><SubscribeButton channelId={channel.id} /></div>
          </div>
        </header>
      ) : (
        <Skeleton className="h-[138px] rounded-xl" />
      )}

      <h2 className="text-lg font-bold mt-8 mb-4">Videos</h2>
      {videos && videos.length === 0 ? (
        <EmptyState icon={IconVideo} title="This channel has no videos yet" />
      ) : (
        <>
          <div data-testid="channel-videos">
            <VideoGrid videos={videos || []} loading={!videos} />
          </div>
          {hasMore && (
            <div className="flex justify-center mt-8">
              <Button variant="secondary" loading={loadingMore} onClick={loadMore}>Load more</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
