import { useRef, useState } from 'react';
import { uploadRawVideo } from '../../api/videos';
import { errorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { addMyVideoId } from '../../utils/myVideosStorage.js';
import Modal from '../../components/Modal.jsx';
import Button from '../../components/Button.jsx';
import { IconCheckCircle, IconFilm, IconUpload, IconX } from '../../components/icons.jsx';

const MAX_FILE_BYTES = 500 * 1024 * 1024; // khớp spring.servlet.multipart.max-file-size: 500MB

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * UploadModal.jsx — Hộp thoại tải video thô (.mp4) lên MinIO (tạo bản nháp DRAFT).
 * Tải xong tự động chuyển sang VideoEditor để nhập thông tin và xuất bản.
 */
export default function UploadModal({ open, onClose, onUploaded }) {
  const { user } = useAuth();
  const toast = useToast();
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  function resetState() {
    setFile(null);
    setDragOver(false);
    setError('');
    setProgress(0);
  }

  function handleClose() {
    if (uploading) return;
    resetState();
    onClose?.();
  }

  function selectFile(candidate) {
    setError('');
    if (!candidate) return;
    const isMp4Ext = candidate.name.toLowerCase().endsWith('.mp4');
    const isMp4Mime = !candidate.type || candidate.type === 'video/mp4';
    if (!isMp4Ext || !isMp4Mime) {
      setFile(null);
      setError('Định dạng không hợp lệ. Hệ thống hiện chỉ hỗ trợ tệp video MP4 (.mp4).');
      return;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      setFile(null);
      setError('Dung lượng tệp vượt quá giới hạn 500 MB.');
      return;
    }
    setFile(candidate);
    setProgress(0);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragOver(false);
    if (uploading) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) selectFile(dropped);
  }

  async function handleUpload() {
    if (!file || uploading) return;
    setUploading(true);
    setError('');
    setProgress(0);
    try {
      const res = await uploadRawVideo(file, setProgress);
      const videoId = res.videoId;
      addMyVideoId(user?.userId, videoId);
      const previewUrl = URL.createObjectURL(file);
      toast.success('Đã tải tệp video lên! Hãy hoàn tất thông tin để xuất bản.');
      resetState();
      onUploaded?.(videoId, { fileName: file.name, previewUrl });
    } catch (err) {
      setError(errorMessage(err, {}, 'Tải tệp thất bại, vui lòng thử lại.'));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Tải video lên"
      subtitle="Chọn tệp MP4 từ máy tính để tạo bản nháp, sau đó thiết lập thông tin và xuất bản."
      size="md"
      footer={(
        <>
          <Button variant="secondary" onClick={handleClose} disabled={uploading}>Hủy</Button>
          <Button icon={IconUpload} onClick={handleUpload} loading={uploading} disabled={!file}>
            {uploading ? `Đang tải lên (${progress}%)` : 'Tải lên & Tiếp tục'}
          </Button>
        </>
      )}
    >
      <div className="space-y-4">
        <div
          onDragOver={(e) => { e.preventDefault(); if (!uploading) setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => !uploading && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !uploading) inputRef.current?.click(); }}
          className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer
            ${dragOver ? 'border-accent bg-accent-soft/60' : 'border-line bg-surface-2/60 hover:border-brand hover:bg-surface-2'}
            ${uploading ? 'pointer-events-none opacity-75' : ''}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,.mp4"
            className="hidden"
            onChange={(e) => selectFile(e.target.files?.[0])}
          />
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent">
            <IconUpload className="w-7 h-7" />
          </div>
          <p className="font-semibold text-fg">Kéo thả tệp video vào đây hoặc bấm để chọn tệp</p>
          <p className="mt-1 text-xs text-muted">Định dạng hỗ trợ: MP4 (.mp4) · Tối đa 500 MB</p>
        </div>

        {file && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                <IconFilm className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate" title={file.name}>{file.name}</p>
                <p className="text-xs text-muted">{formatBytes(file.size)}</p>
              </div>
            </div>
            {!uploading && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setFile(null); setProgress(0); }}
                className="p-1.5 rounded-full text-muted hover:text-fg hover:bg-surface-3"
                aria-label="Bỏ chọn tệp"
              >
                <IconX className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {uploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-muted">Đang tải tệp thô lên máy chủ...</span>
              <span className="text-accent">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger-fg">
            {error}
          </p>
        )}

        <div className="flex items-start gap-2 rounded-xl bg-accent-soft/60 px-3.5 py-2.5 text-xs text-muted">
          <IconCheckCircle className="w-4 h-4 shrink-0 text-accent mt-0.5" />
          <span>
            Sau khi tải tệp lên, video được lưu ở trạng thái <b className="text-fg">Bản nháp</b>. Bạn có thể nhập tiêu đề, mô tả, thể loại và bấm Xuất bản ngay hoặc quay lại sau.
          </span>
        </div>
      </div>
    </Modal>
  );
}
