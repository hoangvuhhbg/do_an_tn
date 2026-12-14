import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getVideo } from '../../api/videos';
import { errorMessage } from '../../api/client';
import { getMyVideoIds, addMyVideoId, removeMyVideoId } from '../../utils/myVideosStorage.js';
import { genreLabel, splitGenres } from '../../utils/genres';
import { formatDateTime, formatDuration } from '../../utils/format';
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
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  PROCESSING: { label: 'Đang xử lý', tone: 'info' },
  COMPLETED: { label: 'Đã xuất bản', tone: 'success' },
  FAILED: { label: 'Lỗi xử lý', tone: 'danger' },
  BLOCKED: { label: 'Đã khóa', tone: 'warning' },
};

const FILTER_TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'DRAFT', label: 'Bản nháp' },
  { key: 'PROCESSING', label: 'Đang xử lý' },
  { key: 'COMPLETED', label: 'Đã xuất bản' },
  { key: 'FAILED', label: 'Lỗi' },
];

/**
 * MyVideo.jsx — Quản lý video đã tải lên của người dùng.
 * Lấy trạng thái mới nhất của từng video qua GET /api/v1/videos/watch?v={id}.
 */
export default function MyVideo() {
  usePageTitle('Video của tôi');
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
        toast.error('Video này thuộc về tài khoản khác.');
        return;
      }
      addMyVideoId(user?.userId, v.id);
      setTrackOpen(false);
      setTrackId('');
      toast.success(`Đã thêm video "${v.title}" vào danh sách.`);
      await loadVideos(false);
    } catch (err) {
      toast.error(errorMessage(err, { 404: 'Không tìm thấy video với mã này.' }));
    } finally {
      setTracking(false);
    }
  }

  function confirmRemove() {
    if (!toRemove) return;
    removeMyVideoId(user?.userId, toRemove.id);
    setVideos((prev) => (prev || []).filter((v) => v.id !== toRemove.id));
    toast.success('Đã gỡ video khỏi danh sách theo dõi.');
    setToRemove(null);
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
        <IconArrowLeft className="w-4 h-4" /> Quay lại trang chủ
      </Link>

      <div className="flex items-end justify-between gap-6 pb-6 mb-6 border-b border-line">
        <div>
          <h1 className="page-title">Video của tôi</h1>
          <p className="page-subtitle">
            Tải video lên, hoàn thiện thông tin bản nháp và theo dõi tiến trình xử lý
            {videos?.length ? ` · ${videos.length} video` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="secondary" onClick={() => setTrackOpen(true)} icon={IconPlus}>
            Thêm theo ID
          </Button>
          <Button variant="secondary" onClick={() => loadVideos(false)} loading={refreshing}>
            Làm mới
          </Button>
          <Button icon={IconUpload} onClick={() => setUploadOpen(true)}>
            Tải video lên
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
          title={videos.length === 0 ? 'Bạn chưa tải video nào lên' : 'Không có video nào ở trạng thái này'}
          description={
            videos.length === 0
              ? 'Nhấn “Tải video lên” để chọn tệp MP4 từ máy tính, nhập thông tin và xuất bản lên VideoHub.'
              : 'Thử chuyển sang tab trạng thái khác hoặc tải thêm video mới.'
          }
          action={
            videos.length === 0 && (
              <Button icon={IconUpload} onClick={() => setUploadOpen(true)}>Tải video đầu tiên</Button>
            )
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-surface-2/60 text-xs font-semibold uppercase tracking-wider text-subtle">
                <th className="py-3.5 px-5">Video</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4">Thể loại</th>
                <th className="py-3.5 px-4">Ngày tạo</th>
                <th className="py-3.5 px-5 text-right">Thao tác</th>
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
                            duration={formatDuration(v.durationSeconds)}
                          />
                        </div>
                        <div className="min-w-0 max-w-md">
                          <p className="font-semibold text-sm text-fg truncate" title={v.title}>{v.title}</p>
                          <p className="text-xs text-muted mt-0.5 line-clamp-1">
                            {v.description || (v.status === 'DRAFT' ? 'Chưa có mô tả · Nhấn Chỉnh sửa để hoàn tất' : 'Không có mô tả')}
                          </p>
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
                            Chỉnh sửa & Xuất bản
                          </Button>
                        )}
                        {v.status === 'COMPLETED' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={IconPlay}
                            to={`/watch?v=${v.id}`}
                          >
                            Xem video
                          </Button>
                        )}
                        {v._unavailable && (
                          <span className="inline-flex items-center gap-1 text-xs text-warning-fg mr-1">
                            <IconAlert className="w-3.5 h-3.5" /> Không truy cập được
                          </span>
                        )}
                        <button
                          type="button"
                          title="Gỡ khỏi danh sách"
                          aria-label="Gỡ khỏi danh sách"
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
        title="Thêm video theo mã ID"
        subtitle="Nhập mã video bạn đã tải lên trước đó để kiểm tra trạng thái hoặc xuất bản."
        size="sm"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setTrackOpen(false)} disabled={tracking}>Hủy</Button>
            <Button type="submit" form="track-video-form" loading={tracking} disabled={!trackId.trim()}>
              Kiểm tra & Thêm
            </Button>
          </>
        )}
      >
        <form id="track-video-form" onSubmit={handleTrackById}>
          <Input
            label="Mã video (Video ID)"
            autoFocus
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            placeholder="Ví dụ: aB3x_Kq9mPw"
            hint="Mã video trả về khi gọi API /api/v1/videos/upload."
          />
        </form>
      </Modal>

      <ConfirmModal
        open={!!toRemove}
        onClose={() => setToRemove(null)}
        onConfirm={confirmRemove}
        title="Gỡ video khỏi danh sách?"
        confirmText="Gỡ"
        message={(
          <>
            Video <b className="text-fg">“{toRemove?.title}”</b> sẽ được gỡ khỏi danh sách theo dõi trên trình duyệt này. Dữ liệu trên máy chủ không bị xóa.
          </>
        )}
      />
    </div>
  );
}
