import { useEffect, useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../Button.jsx';
import Input from '../Input.jsx';
import Skeleton from '../Skeleton.jsx';
import { IconCheck, IconPlus } from '../icons.jsx';
import { addVideoToPlaylist, createPlaylist, playlistsForVideo, removeVideoFromPlaylist } from '../../api/playlists';
import { errorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext.jsx';

/** Hộp "Lưu vào danh sách phát": tick để thêm/bỏ video, tạo playlist mới ngay trong hộp. */
export default function SaveToPlaylistModal({ open, onClose, videoId, onChange }) {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setItems(null);
    setCreating(false);
    setNewName('');
    playlistsForVideo(videoId)
      .then(setItems)
      .catch((e) => { toast.error(errorMessage(e)); setItems([]); });
  }, [open, videoId, toast]);

  const notify = (list) => onChange?.(list.some((p) => p.contains));

  async function toggle(p) {
    setBusyId(p.id);
    try {
      const res = p.contains ? await removeVideoFromPlaylist(p.id, videoId) : await addVideoToPlaylist(p.id, videoId);
      const next = items.map((x) => (x.id === p.id ? { ...x, contains: res.contains } : x));
      setItems(next);
      notify(next);
      toast.success(res.contains ? `Saved to "${p.name}"` : `Removed from "${p.name}"`);
    } catch (e) {
      toast.error(errorMessage(e, { 409: 'This video is already in this playlist.' }));
    } finally {
      setBusyId(null);
    }
  }

  async function create(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setSaving(true);
    try {
      const pl = await createPlaylist(name);
      await addVideoToPlaylist(pl.id, videoId);
      const next = [...(items || []), { id: pl.id, name: pl.name, contains: true }];
      setItems(next);
      notify(next);
      setCreating(false);
      setNewName('');
      toast.success(`Created "${pl.name}" and saved the video`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Save to playlist" size="sm">
      <div className="space-y-1 max-h-72 overflow-y-auto -mx-2">
        {items === null && [0, 1, 2].map((i) => <Skeleton key={i} className="h-10 mx-2 my-1" />)}
        {items?.length === 0 && <p className="text-sm text-muted px-2 py-3">You don't have any playlists yet.</p>}
        {items?.map((p) => (
          <button key={p.id} onClick={() => toggle(p)} disabled={busyId === p.id}
            className="w-full flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-surface-2 text-left disabled:opacity-60">
            <span className={`grid place-items-center w-5 h-5 rounded border transition-colors
              ${p.contains ? 'bg-accent border-accent' : 'border-subtle'}`}>
              {p.contains && <IconCheck className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
            </span>
            <span className="text-sm truncate">{p.name}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 pt-4 border-t border-line">
        {creating ? (
          <form onSubmit={create} className="space-y-3">
            <Input label="Playlist name" autoFocus maxLength={100} value={newName}
              onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Weekend movies" />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
              <Button type="submit" loading={saving} disabled={!newName.trim()}>Create</Button>
            </div>
          </form>
        ) : (
          <Button variant="ghost" icon={IconPlus} onClick={() => setCreating(true)} className="-ml-2">
            Create new playlist
          </Button>
        )}
      </div>
    </Modal>
  );
}
