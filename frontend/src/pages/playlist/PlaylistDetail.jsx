import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { getPlaylist, removeVideoFromPlaylist } from '../../api/playlists';
import { errorMessage } from '../../api/client';
import Button from '../../components/Button.jsx';
import { ConfirmModal } from '../../components/Modal.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import Thumbnail from '../../components/Thumbnail.jsx';
import { IconAlert, IconArrowLeft, IconLock, IconPlay, IconPlaylist, IconPlus, IconTrash } from '../../components/icons.jsx';
import { formatDate, formatDuration, formatViews } from '../../utils/format';

/**
 * PlaylistDetail.jsx — chi tiết một danh sách phát.
 * videoList → bảng; mỗi dòng: outVideoThumbnail, outVideoTitle, btnWatchVideo, btnRemoveVideo.
 * btnAddVideo → hướng dẫn dùng nút "Lưu" ở trang xem video; btnBack → về PlaylistManagement.
 */
export default function PlaylistDetail() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const [playlist, setPlaylist] = useState(null);
  const [error, setError] = useState(null);
  usePageTitle(playlist?.name || 'Danh sách phát');
  const [toRemove, setToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = () => {
    setError(null);
    getPlaylist(id).then(setPlaylist).catch((e) => setError(e.response?.status || 'other'));
  };
  useEffect(load, [id]);

  async function onRemove() {
    setRemoving(true);
    try {
      await removeVideoFromPlaylist(id, toRemove.id);
      setPlaylist((p) => ({ ...p, videos: p.videos.filter((v) => v.id !== toRemove.id) }));
      toast.success('Đã xóa video khỏi danh sách phát');
      setToRemove(null);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRemoving(false);
    }
  }

  function onAddVideo() {
    toast.info('Mở một video bất kỳ rồi bấm nút “Lưu” để thêm vào danh sách phát này.', { duration: 5000 });
    navigate('/');
  }

  const back = (
    <Link to="/playlists" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
      <IconArrowLeft className="w-4 h-4" /> Quay lại danh sách phát của tôi
    </Link>
  );

  if (error === 403 || error === 404) {
    return (
      <div className="page">
        {back}
        <EmptyState icon={error === 403 ? IconLock : IconPlaylist}
          title={error === 403 ? 'Bạn không có quyền xem danh sách phát này' : 'Không tìm thấy danh sách phát'}
          description={error === 403 ? 'Danh sách phát chỉ hiển thị với người tạo ra nó.' : 'Danh sách phát có thể đã bị xóa.'}
          action={<Button to="/playlists">Về danh sách phát của tôi</Button>} />
      </div>
    );
  }
  if (error) {
    return <div className="page">{back}<EmptyState icon={IconAlert} title="Không tải được danh sách phát"
      action={<Button variant="secondary" onClick={load}>Thử lại</Button>} /></div>;
  }

  const videos = playlist?.videos || [];
  const totalSeconds = videos.reduce((s, v) => s + (v.durationSeconds || 0), 0);

  return (
    <div className="page">
      {back}
      <div className="grid grid-cols-[360px_minmax(0,1fr)] gap-8 items-start">
        {/* ---- thẻ thông tin playlist ---- */}
        <section className="sticky top-20 rounded-2xl overflow-hidden border border-line bg-gradient-to-b from-accent/25 via-surface to-surface p-6">
          {playlist ? (
            <>
              <Thumbnail src={videos[0]?.thumbnailUrl} title={playlist.name} className="shadow-card" />
              <h1 className="mt-5 text-2xl font-bold leading-tight break-words">{playlist.name}</h1>
              <p className="mt-2 text-sm text-muted">
                {videos.length} video{totalSeconds > 0 && ` · ${formatDuration(totalSeconds)}`}
              </p>
              <p className="text-sm text-subtle">Tạo ngày {formatDate(playlist.createdAt)} · Mã danh sách: #{playlist.id}</p>
              <div className="mt-6 flex gap-2">
                <Button icon={IconPlay} disabled={!videos.length} className="flex-1"
                  onClick={() => navigate(`/watch?v=${encodeURIComponent(videos[0].id)}`)}>Phát tất cả</Button>
                <Button variant="secondary" icon={IconPlus} onClick={onAddVideo}>Thêm video</Button>
              </div>
            </>
          ) : (
            <div className="space-y-3"><Skeleton className="aspect-video rounded-xl" /><Skeleton className="h-7 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
          )}
        </section>

        {/* ---- danh sách video ---- */}
        <section className="card overflow-hidden">
          <div className="grid grid-cols-[48px_176px_minmax(0,1fr)_auto] gap-4 items-center px-5 py-3 border-b border-line table-head">
            <span className="text-center">TT</span><span>Ảnh thu nhỏ</span><span>Tên video</span><span className="pr-2">Thao tác</span>
          </div>
          {playlist === null ? (
            Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-line/60">
                <Skeleton className="w-8 h-4" /><Skeleton className="w-44 aspect-video rounded-lg" /><Skeleton className="h-4 flex-1" />
              </div>
            ))
          ) : videos.length === 0 ? (
            <EmptyState icon={IconPlaylist} title="Danh sách phát chưa có video"
              description="Khi xem một video, bấm nút “Lưu” và chọn danh sách phát này để thêm video vào đây."
              action={<Button icon={IconPlus} onClick={onAddVideo}>Tìm video để thêm</Button>} />
          ) : (
            <ul>
              {videos.map((v, i) => (
                <li key={v.id} className="group grid grid-cols-[48px_176px_minmax(0,1fr)_auto] gap-4 items-center px-5 py-3 border-b border-line/60 last:border-0 hover:bg-surface-2/60">
                  <span className="text-center text-sm text-subtle">{i + 1}</span>
                  <Link to={`/watch?v=${encodeURIComponent(v.id)}`}>
                    <Thumbnail src={v.thumbnailUrl} title={v.title} duration={v.durationSeconds} rounded="rounded-lg" />
                  </Link>
                  <div className="min-w-0">
                    <Link to={`/watch?v=${encodeURIComponent(v.id)}`} className="font-semibold line-clamp-2 hover:text-accent">{v.title}</Link>
                    <p className="text-[13px] text-muted mt-1 truncate">{v.channelName || 'Kênh ẩn danh'} · {formatViews(v.viewCount)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="info" icon={IconPlay} to={`/watch?v=${encodeURIComponent(v.id)}`}>Xem video</Button>
                    <Button size="sm" variant="danger" icon={IconTrash} onClick={() => setToRemove(v)}>Xóa khỏi playlist</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmModal open={!!toRemove} onClose={() => setToRemove(null)} onConfirm={onRemove} loading={removing}
        title="Xóa video khỏi danh sách phát?" confirmText="Xóa khỏi playlist"
        message={<>Video <b className="text-fg">“{toRemove?.title}”</b> sẽ bị xóa khỏi danh sách phát <b className="text-fg">“{playlist?.name}”</b>.</>} />
    </div>
  );
}
