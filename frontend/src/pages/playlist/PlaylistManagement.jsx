import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { createPlaylist, deletePlaylist, listPlaylists } from '../../api/playlists';
import { errorMessage } from '../../api/client';
import Button from '../../components/Button.jsx';
import Input from '../../components/Input.jsx';
import Modal, { ConfirmModal } from '../../components/Modal.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import Thumbnail from '../../components/Thumbnail.jsx';
import { IconAlert, IconArrowLeft, IconEye, IconPlay, IconPlaylist, IconPlus, IconTrash } from '../../components/icons.jsx';
import { formatDate } from '../../utils/format';

/**
 * PlaylistManagement.jsx — "Danh sách phát của tôi".
 * playlistList → lưới thẻ; mỗi thẻ: outPlaylistName, outVideoCount, btnViewPlaylist, btnDelete.
 * btnCreatePlaylist → hộp tạo mới; btnBack → "Quay lại trang chủ".
 */
export default function PlaylistManagement() {
  usePageTitle('Danh sách phát');
  const toast = useToast();
  const navigate = useNavigate();
  const [playlists, setPlaylists] = useState(null);
  const [error, setError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => {
    setError('');
    listPlaylists().then(setPlaylists).catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, []);

  async function onCreate(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const pl = await createPlaylist(name.trim());
      setPlaylists((list) => [pl, ...(list || [])]);
      setCreateOpen(false);
      setName('');
      toast.success(`Đã tạo danh sách phát "${pl.name}"`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  async function onDelete() {
    setDeleting(true);
    try {
      await deletePlaylist(toDelete.id);
      setPlaylists((list) => list.filter((p) => p.id !== toDelete.id));
      toast.success(`Đã xóa "${toDelete.name}"`);
      setToDelete(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
        <IconArrowLeft className="w-4 h-4" /> Quay lại trang chủ
      </Link>
      <div className="flex items-end justify-between gap-6 pb-6 mb-8 border-b border-line">
        <div>
          <h1 className="page-title">Danh sách phát của tôi</h1>
          <p className="page-subtitle">
            Quản lý và sắp xếp các bộ sưu tập video cá nhân
            {playlists?.length ? ` · ${playlists.length} danh sách phát` : ''}
          </p>
        </div>
        <Button icon={IconPlus} onClick={() => setCreateOpen(true)}>Tạo danh sách phát mới</Button>
      </div>

      {error ? (
        <EmptyState icon={IconAlert} title="Không tải được danh sách phát" description={error}
          action={<Button variant="secondary" onClick={load}>Thử lại</Button>} />
      ) : playlists === null ? (
        <div className="grid grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i}><Skeleton className="aspect-video rounded-xl" /><Skeleton className="h-4 w-2/3 mt-3" /><Skeleton className="h-3 w-1/3 mt-2" /></div>
          ))}
        </div>
      ) : playlists.length === 0 ? (
        <EmptyState icon={IconPlaylist} title="Bạn chưa có danh sách phát nào"
          description="Tạo danh sách phát để lưu lại những video bạn muốn xem sau, hoặc bấm “Lưu” khi đang xem video."
          action={<Button icon={IconPlus} onClick={() => setCreateOpen(true)}>Tạo danh sách phát đầu tiên</Button>} />
      ) : (
        <div className="grid grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-x-6 gap-y-8">
          {playlists.map((p) => (
            <div key={p.id} className="group">
              <button onClick={() => navigate(`/playlists/${p.id}`)} className="relative block w-full text-left">
                {/* hiệu ứng xếp chồng của bộ sưu tập */}
                <div className="absolute inset-x-3 -top-2 h-4 rounded-t-xl bg-surface-3/70" />
                <div className="absolute inset-x-1.5 -top-1 h-4 rounded-t-xl bg-surface-3" />
                <div className="relative">
                  <Thumbnail src={p.thumbnailUrl} title={p.name} />
                  <div className="absolute inset-y-0 right-0 w-2/5 rounded-r-xl bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center">
                    <IconPlaylist className="w-6 h-6 text-white" />
                    <span className="mt-1 text-sm font-semibold text-white">{p.videoCount} video</span>
                  </div>
                  <div className="absolute inset-0 rounded-xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-white"><IconPlay className="w-4 h-4" /> Xem danh sách</span>
                  </div>
                </div>
              </button>
              <div className="flex items-start justify-between gap-2 mt-3">
                <div className="min-w-0">
                  <h3 className="font-semibold truncate" title={p.name}>{p.name}</h3>
                  <p className="text-[13px] text-subtle">{p.videoCount} video · Tạo {formatDate(p.createdAt)}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <IconBtn title="Xem chi tiết" onClick={() => navigate(`/playlists/${p.id}`)}><IconEye className="w-[18px] h-[18px]" /></IconBtn>
                  <IconBtn title="Xóa danh sách phát" danger onClick={() => setToDelete(p)}><IconTrash className="w-[18px] h-[18px]" /></IconBtn>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => !creating && setCreateOpen(false)} title="Tạo danh sách phát mới" size="sm"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>Hủy</Button>
            <Button type="submit" form="create-playlist" loading={creating} disabled={!name.trim()}>Tạo</Button>
          </>
        )}>
        <form id="create-playlist" onSubmit={onCreate}>
          <Input label="Tên danh sách phát" autoFocus maxLength={100} value={name}
            onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Phim khoa học viễn tưởng" hint={`${name.length}/100 ký tự`} />
        </form>
      </Modal>

      <ConfirmModal open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={onDelete} loading={deleting}
        title="Xóa danh sách phát?" confirmText="Xóa"
        message={<>Danh sách phát <b className="text-fg">“{toDelete?.name}”</b> và {toDelete?.videoCount} video đã lưu trong đó sẽ bị xóa khỏi bộ sưu tập. Video gốc không bị ảnh hưởng.</>} />
    </div>
  );
}

function IconBtn({ title, danger, onClick, children }) {
  return (
    <button title={title} aria-label={title} onClick={onClick}
      className={`p-2 rounded-full text-muted transition-colors ${danger ? 'hover:text-danger-fg hover:bg-danger/10' : 'hover:text-fg hover:bg-surface-2'}`}>
      {children}
    </button>
  );
}
