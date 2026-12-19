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
 * btnCreatePlaylist → hộp tạo mới; btnBack → "Back to home".
 */
export default function PlaylistManagement() {
  usePageTitle('Playlists');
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
      toast.success(`Playlist "${pl.name}" created`);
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
      toast.success(`Deleted "${toDelete.name}"`);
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
        <IconArrowLeft className="w-4 h-4" /> Back to home
      </Link>
      <div className="flex items-end justify-between gap-6 pb-6 mb-8 border-b border-line">
        <div>
          <h1 className="page-title">My playlists</h1>
          <p className="page-subtitle">
            Manage and organize your video collections
            {playlists?.length ? ` · ${playlists.length} ${playlists.length === 1 ? 'playlist' : 'playlists'}` : ''}
          </p>
        </div>
        <Button icon={IconPlus} onClick={() => setCreateOpen(true)}>Create new playlist</Button>
      </div>

      {error ? (
        <EmptyState icon={IconAlert} title="Could not load playlists" description={error}
          action={<Button variant="secondary" onClick={load}>Retry</Button>} />
      ) : playlists === null ? (
        <div className="grid grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i}><Skeleton className="aspect-video rounded-xl" /><Skeleton className="h-4 w-2/3 mt-3" /><Skeleton className="h-3 w-1/3 mt-2" /></div>
          ))}
        </div>
      ) : playlists.length === 0 ? (
        <EmptyState icon={IconPlaylist} title="You don't have any playlists yet"
          description="Create a playlist to keep videos for later, or click “Save” while watching a video."
          action={<Button icon={IconPlus} onClick={() => setCreateOpen(true)}>Create your first playlist</Button>} />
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
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-white"><IconPlay className="w-4 h-4" /> View playlist</span>
                  </div>
                </div>
              </button>
              <div className="flex items-start justify-between gap-2 mt-3">
                <div className="min-w-0">
                  <h3 className="font-semibold truncate" title={p.name}>{p.name}</h3>
                  <p className="text-[13px] text-subtle">{p.videoCount} {p.videoCount === 1 ? 'video' : 'videos'} · Created {formatDate(p.createdAt)}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <IconBtn title="View details" onClick={() => navigate(`/playlists/${p.id}`)}><IconEye className="w-[18px] h-[18px]" /></IconBtn>
                  <IconBtn title="Delete playlist" danger onClick={() => setToDelete(p)}><IconTrash className="w-[18px] h-[18px]" /></IconBtn>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => !creating && setCreateOpen(false)} title="Create new playlist" size="sm"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>Cancel</Button>
            <Button type="submit" form="create-playlist" loading={creating} disabled={!name.trim()}>Create</Button>
          </>
        )}>
        <form id="create-playlist" onSubmit={onCreate}>
          <Input label="Playlist name" autoFocus maxLength={100} value={name}
            onChange={(e) => setName(e.target.value)} placeholder="e.g. Sci-fi movies" hint={`${name.length}/100 characters`} />
        </form>
      </Modal>

      <ConfirmModal open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={onDelete} loading={deleting}
        title="Delete playlist?" confirmText="Delete"
        message={<>The playlist <b className="text-fg">“{toDelete?.name}”</b> and the {toDelete?.videoCount} saved {toDelete?.videoCount === 1 ? 'video' : 'videos'} in it will be removed from your collection. The original videos are not affected.</>} />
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
