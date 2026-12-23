import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { deleteVideo, getVideo, retryTranscode } from '../../api/videos';
import { errorMessage } from '../../api/client';
import { getMyVideoIds, addMyVideoId, removeMyVideoId } from '../../utils/myVideosStorage.js';
import { genreLabel, splitGenres } from '../../utils/genres';
import { formatDateTime } from '../../utils/format';
import Button from '../../components/Button.jsx';
import Badge from '../../components/Badge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Modal, { ConfirmModal } from '../../components/Modal.jsx';
import Input from '../../components/Input.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import Spinner from '../../components/Spinner.jsx';
import Thumbnail from '../../components/Thumbnail.jsx';
import UploadModal from './UploadModal.jsx';
import {
  IconAlert, IconArrowLeft, IconFilm, IconPlay, IconPlus, IconSettings, IconTrash, IconUpload, IconVideo,
} from '../../components/icons.jsx';

const STATUS_META = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  PROCESSING: { label: 'Processing', tone: 'info' },
  COMPLETED: { label: 'Published', tone: 'success' },
  FAILED: { label: 'Processing failed', tone: 'danger' },
  BLOCKED: { label: 'Blocked', tone: 'warning' },
};

const FILTER_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'DRAFT', label: 'Draft' },
  { key: 'PROCESSING', label: 'Processing' },
  { key: 'COMPLETED', label: 'Published' },
  { key: 'FAILED', label: 'Failed' },
];

/**
 * MyVideo.jsx — Quản lý video đã tải lên của người dùng.
 * Lấy trạng thái mới nhất của từng video qua GET /api/v1/videos/watch?v={id}.
 */
export default function MyVideo() {
  usePageTitle('My videos');
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [videos, setVideos] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('ALL');

  const [uploadOpen, setUploadOpen] = useState(searchParams.get('upload') === '1');
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackId, setTrackId] = useState('');
  const [tracking, setTracking] = useState(false);
  const [toRemove, setToRemove] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [retryingId, setRetryingId] = useState(null);

  useEffect(() => {
    if (searchParams.get('upload') === '1') {
      setUploadOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('upload');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const loadVideos = useCallback(async (silent = false) => {
    const ids = getMyVideoIds(user?.userId);
    if (ids.length === 0) {
      setVideos([]);
      return;
    }
    if (!silent) setRefreshing(true);
    const results = await Promise.allSettled(ids.map((id) => getVideo(id)));
    const list = [];
    results.forEach((res, idx) => {
      if (res.status === 'fulfilled' && res.value?.video) {
        list.push(res.value.video);
      } else {
        list.push({
          id: ids[idx],
          title: `Video (${ids[idx]})`,
          status: 'BLOCKED',
          _unavailable: true,
        });
      }
    });
    setVideos(list);
    if (!silent) setRefreshing(false);
  }, [user?.userId]);

  useEffect(() => {
    loadVideos(false);
  }, [loadVideos]);

  // Tự động cập nhật trạng thái mỗi 5s khi có video đang PROCESSING
  const hasProcessing = useMemo(
    () => (videos || []).some((v) => v.status === 'PROCESSING'),
    [videos],
  );
  useEffect(() => {
    if (!hasProcessing) return undefined;
    const timer = setInterval(() => loadVideos(true), 5000);
    return () => clearInterval(timer);
  }, [hasProcessing, loadVideos]);

  function handleUploaded(videoId, { previewUrl }) {
    setUploadOpen(false);
    navigate(`/my-videos/${videoId}/edit`, { state: { previewUrl } });
  }

  async function handleTrackById(e) {
    e.preventDefault();
    const id = trackId.trim();
    if (!id) return;
    setTracking(true);
    try {
      const res = await getVideo(id);
      const v = res.video;
      if (v.uploader?.id && user?.userId && v.uploader.id !== user.userId) {
        toast.error('This video belongs to another account.');
        return;
      }
      addMyVideoId(user?.userId, v.id);
      setTrackOpen(false);
      setTrackId('');
      toast.success(`Added video "${v.title}" to the list.`);
      await loadVideos(false);
    } catch (err) {
      toast.error(errorMessage(err, { 404: 'No video found with this ID.' }));
    } finally {
      setTracking(false);
    }
  }

  // Video còn trên server thì xóa thật (DELETED); video không mở được (đã xóa / bị khóa) chỉ bỏ khỏi danh sách
  async function confirmRemove() {
    if (!toRemove) return;
    const target = toRemove;
    if (!target._unavailable) {
      setDeleting(true);
      try {
        await deleteVideo(target.id);
      } catch (err) {
        if (err?.response?.status !== 404) {   // 404: server không còn video, vẫn bỏ khỏi danh sách
          toast.error(errorMessage(err, {
            403: 'You are not the owner of this video.',
          }));
          setDeleting(false);
          return;
        }
      }
      setDeleting(false);
    }
    removeMyVideoId(user?.userId, target.id);
    setVideos((prev) => (prev || []).filter((v) => v.id !== target.id));
    toast.success(target._unavailable ? 'Video removed from your list.' : 'Video deleted.');
    setToRemove(null);
  }

  async function handleRetryTranscode(videoId) {
    setRetryingId(videoId);
    try {
      const res = await retryTranscode(videoId);
      const updated = res?.video;
      setVideos((prev) => (prev || []).map((item) => (
        item.id === videoId ? (updated || { ...item, status: 'PROCESSING' }) : item
      )));
      toast.success('Transcoding retry queued.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRetryingId(null);
    }
  }

  const filtered = useMemo(() => {
    if (!videos) return [];
    if (filter === 'ALL') return videos;
    return videos.filter((v) => v.status === filter);
  }, [videos, filter]);

  const counts = useMemo(() => {
    const map = { ALL: videos?.length || 0, DRAFT: 0, PROCESSING: 0, COMPLETED: 0, FAILED: 0 };
    (videos || []).forEach((v) => {
      if (map[v.status] !== undefined) map[v.status] += 1;
    });
    return map;
  }, [videos]);

  return (
    <div className="page">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
        <IconArrowLeft className="w-4 h-4" /> Back to home
      </Link>

      <div className="flex items-end justify-between gap-6 pb-6 mb-6 border-b border-line">
        <div>
          <h1 className="page-title">My videos</h1>
          <p className="page-subtitle">
            Upload videos, complete draft details and track processing
            {videos?.length ? ` · ${videos.length} ${videos.length === 1 ? 'video' : 'videos'}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="secondary" onClick={() => setTrackOpen(true)} icon={IconPlus}>
            Add by ID
          </Button>
          <Button variant="secondary" onClick={() => loadVideos(false)} loading={refreshing}>
            Refresh
          </Button>
          <Button icon={IconUpload} onClick={() => setUploadOpen(true)}>
            Upload video
          </Button>
        </div>
      </div>

      {/* Bộ lọc trạng thái */}
      <div className="flex items-center gap-2 mb-6">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium border transition-colors
                ${active
                  ? 'bg-accent text-white border-accent'
                  : 'bg-surface text-muted border-line hover:text-fg hover:bg-surface-2'}`}
            >
              <span>{tab.label}</span>
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${active ? 'bg-white/20 text-white' : 'bg-surface-2 text-subtle'}`}>
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {videos === null ? (
        <div className="card p-6 space-y-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="w-36 aspect-video rounded-lg shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={IconVideo}
          title={videos.length === 0 ? "You haven't uploaded any videos yet" : 'No videos with this status'}
          description={
            videos.length === 0
              ? 'Click “Upload video” to choose an MP4 file, fill in the details and publish it to VideoHub.'
              : 'Try another status tab or upload a new video.'
          }
          action={
            videos.length === 0 && (
              <Button icon={IconUpload} onClick={() => setUploadOpen(true)}>Upload your first video</Button>
            )
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-surface-2/60 text-xs font-semibold uppercase tracking-wider text-subtle">
                <th className="py-3.5 px-5">Video</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Genre</th>
                <th className="py-3.5 px-4">Created</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((v) => {
                const meta = STATUS_META[v.status] || { label: v.status, tone: 'neutral' };
                const genres = splitGenres(v.genre).map(genreLabel).join(', ');
                return (
                  <tr key={v.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-32 shrink-0">
                          <Thumbnail
                            src={v.thumbnailUrl}
                            title={v.title}
                            duration={v.durationSeconds}
                          />
                        </div>
                        <div className="min-w-0 max-w-md">
                          <p className="font-semibold text-sm text-fg truncate" title={v.title}>{v.title}</p>
                          <p className="text-xs text-muted mt-0.5 line-clamp-1">
                            {v.description || (v.status === 'DRAFT' ? 'No description yet · Click Edit to finish' : 'No description')}
                          </p>
                          {v.status === 'FAILED' && v.failReason && (
                            <p className="text-xs text-danger-fg mt-1 line-clamp-2" title={v.failReason}>
                              Error: {v.failReason}
                            </p>
                          )}
                          <p className="text-[11px] font-mono text-subtle mt-1">ID: {v.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-middle">
                      <Badge tone={meta.tone}>
                        {v.status === 'PROCESSING' && <Spinner className="w-3 h-3" />}
                        {meta.label}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-sm text-muted align-middle">
                      {genres || <span className="text-subtle">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-muted align-middle whitespace-nowrap">
                      {v.createdAt ? formatDateTime(v.createdAt) : '—'}
                    </td>
                    <td className="py-3.5 px-5 align-middle">
                      <div className="flex items-center justify-end gap-2">
                        {v.status === 'DRAFT' && (
                          <Button
                            size="sm"
                            icon={IconSettings}
                            onClick={() => navigate(`/my-videos/${v.id}/edit`)}
                          >
                            Edit & Publish
                          </Button>
                        )}
                        {v.status === 'COMPLETED' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={IconPlay}
                            to={`/watch?v=${v.id}`}
                          >
                            Watch video
                          </Button>
                        )}
                        {v.status === 'FAILED' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={IconUpload}
                            loading={retryingId === v.id}
                            onClick={() => handleRetryTranscode(v.id)}
                          >
                            Retry
                          </Button>
                        )}
                        {v._unavailable && (
                          <span className="inline-flex items-center gap-1 text-xs text-warning-fg mr-1">
                            <IconAlert className="w-3.5 h-3.5" /> Inaccessible
                          </span>
                        )}
                        <button
                          type="button"
                          title={v._unavailable ? 'Remove from list' : 'Delete video'}
                          aria-label={v._unavailable ? 'Remove from list' : 'Delete video'}
                          onClick={() => setToRemove(v)}
                          className="p-2 rounded-full text-muted hover:text-danger-fg hover:bg-danger/10 transition-colors"
                        >
                          <IconTrash className="w-[18px] h-[18px]" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={handleUploaded}
      />

      <Modal
        open={trackOpen}
        onClose={() => !tracking && setTrackOpen(false)}
        title="Add video by ID"
        subtitle="Enter the ID of a video you uploaded earlier to check its status or publish it."
        size="sm"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setTrackOpen(false)} disabled={tracking}>Cancel</Button>
            <Button type="submit" form="track-video-form" loading={tracking} disabled={!trackId.trim()}>
              Check & Add
            </Button>
          </>
        )}
      >
        <form id="track-video-form" onSubmit={handleTrackById}>
          <Input
            label="Video ID"
            autoFocus
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            placeholder="e.g. aB3x_Kq9mPw"
            hint="The ID returned by the /api/v1/videos/upload API."
          />
        </form>
      </Modal>

      <ConfirmModal
        open={!!toRemove}
        onClose={() => !deleting && setToRemove(null)}
        onConfirm={confirmRemove}
        loading={deleting}
        title={toRemove?._unavailable ? 'Remove video from list?' : 'Delete video?'}
        confirmText={toRemove?._unavailable ? 'Remove' : 'Delete'}
        message={toRemove?._unavailable ? (
          <>
            Video <b className="text-fg">“{toRemove?.title}”</b> can no longer be opened (deleted or blocked). It will only be removed from the list in this browser.
          </>
        ) : (
          <>
            Video <b className="text-fg">“{toRemove?.title}”</b> will be deleted. It disappears from the home page, search, recommendations and your channel, and cannot be restored.
          </>
        )}
      />
    </div>
  );
}
