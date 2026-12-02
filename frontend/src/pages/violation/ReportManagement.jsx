import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useToast } from '../../context/ToastContext.jsx';
import { getViolationVideo, listViolations, rejectViolation, resolveViolation } from '../../api/admin';
import { errorMessage } from '../../api/client';
import Button from '../../components/Button.jsx';
import Badge from '../../components/Badge.jsx';
import Modal, { ConfirmModal } from '../../components/Modal.jsx';
import { Textarea } from '../../components/Input.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import Thumbnail from '../../components/Thumbnail.jsx';
import HlsPlayer from '../../components/video/HlsPlayer.jsx';
import {
  IconAlert, IconArrowLeft, IconCheck, IconCheckCircle, IconInfo, IconPlay, IconTrash,
} from '../../components/icons.jsx';
import { formatDateTime, timeAgo } from '../../utils/format';

const TABS = [
  { value: 'PENDING', label: 'Chờ xử lý' },
  { value: 'RESOLVED', label: 'Đã xử lý' },
  { value: 'REJECTED', label: 'Đã bác bỏ' },
  { value: '', label: 'Tất cả' },
];
const REASON_TONE = { COPYRIGHT: 'danger', NOT_FOR_CHILDREN: 'purple', VIOLENCE: 'warning', SPAM: 'info', OTHER: 'neutral' };
const STATUS = {
  PENDING: { label: 'Chờ xử lý', tone: 'warning' },
  RESOLVED: { label: 'Đã xử lý', tone: 'success' },
  REJECTED: { label: 'Đã bác bỏ', tone: 'neutral' },
};
const VIDEO_STATUS = {
  COMPLETED: { label: 'Đang hiển thị', tone: 'success' },
  BLOCKED: { label: 'Đã khóa', tone: 'danger' },
  PENDING: { label: 'Chờ xử lý', tone: 'neutral' },
  PROCESSING: { label: 'Đang xử lý', tone: 'neutral' },
  FAILED: { label: 'Lỗi', tone: 'neutral' },
};

/**
 * ReportManagement.jsx — danh sách báo cáo vi phạm (reportList → bảng, btnBack → "Quay lại trang quản trị").
 * Mỗi ReportItem: Chi tiết, Xem video (để xác thực vi phạm — vai trò WatchVideo trong sơ đồ tuần tự),
 * Xóa video (= khóa video, quyết định C4), Không vi phạm (C5).
 */
export default function ReportManagement() {
  usePageTitle('Quản lý báo cáo vi phạm');
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'PENDING';
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [watching, setWatching] = useState(null); // { report, video?, error? }
  const [action, setAction] = useState(null);     // { type: 'resolve' | 'reject', report }
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setReports(null);
    setError('');
    listViolations(status || undefined).then(setReports).catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, [status]);

  async function openVideo(report) {
    setWatching({ report });
    try {
      setWatching({ report, video: await getViolationVideo(report.id) });
    } catch (e) {
      setWatching({ report, error: errorMessage(e) });
    }
  }

  function startAction(type, report) {
    setNote('');
    setAction({ type, report });
  }

  async function confirmAction() {
    const { type, report } = action;
    setBusy(true);
    try {
      if (type === 'resolve') {
        await resolveViolation(report.id, note.trim() || null);
        toast.success(`Đã khóa video “${report.video.title}”. Các báo cáo chờ của video này được đánh dấu đã xử lý.`);
      } else {
        await rejectViolation(report.id, note.trim() || null);
        toast.success('Đã bác bỏ báo cáo, video giữ nguyên.');
      }
      setAction(null);
      setDetail(null);
      setWatching(null);
      load(); // resolve ảnh hưởng nhiều báo cáo cùng video → tải lại
    } catch (e) {
      toast.error(errorMessage(e, { 409: 'Báo cáo này đã được xử lý trước đó.' }));
      if (e.response?.status === 409) { setAction(null); load(); }
    } finally {
      setBusy(false);
    }
  }

  const actions = (r, size = 'sm') => (r.status === 'PENDING' ? (
    <>
      <Button size={size} variant="danger" icon={IconTrash} onClick={() => startAction('resolve', r)}>Xóa video</Button>
      <Button size={size} variant="success" icon={IconCheck} onClick={() => startAction('reject', r)}>Không vi phạm</Button>
    </>
  ) : null);

  return (
    <div className="page">
      <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
        <IconArrowLeft className="w-4 h-4" /> Quay lại trang quản trị
      </Link>
      <div className="flex items-end justify-between gap-6 mb-6">
        <div>
          <h1 className="page-title">Danh sách báo cáo vi phạm</h1>
          <p className="page-subtitle">Xem video bị báo cáo để xác minh, sau đó khóa video hoặc bác bỏ báo cáo.</p>
        </div>
      </div>

      <div className="flex gap-1 p-1 mb-5 w-fit rounded-xl bg-surface border border-line">
        {TABS.map((t) => (
          <button key={t.value} onClick={() => setParams(t.value === 'PENDING' ? {} : { status: t.value }, { replace: true })}
            className={`px-4 h-9 rounded-lg text-sm font-medium transition-colors
              ${status === t.value ? 'bg-surface-3 text-fg shadow' : 'text-muted hover:text-fg'}`}>
            {t.label}
            {status === t.value && reports && <span className="ml-2 text-xs text-accent-hover">{reports.length}</span>}
          </button>
        ))}
      </div>

      <section className="card overflow-hidden">
        {error ? (
          <EmptyState icon={IconAlert} title="Không tải được danh sách báo cáo" description={error}
            action={<Button variant="secondary" onClick={load}>Thử lại</Button>} />
        ) : reports && reports.length === 0 ? (
          <EmptyState icon={IconCheckCircle} title={status === 'PENDING' ? 'Không có báo cáo nào chờ xử lý' : 'Không có báo cáo nào'}
            description={status === 'PENDING' ? 'Mọi báo cáo vi phạm đã được xử lý.' : 'Chưa có báo cáo nào ở trạng thái này.'} />
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-surface-2/40">
              <tr>
                <th className="table-head px-3 py-3 w-10 text-center">TT</th>
                <th className="table-head px-2 py-3 text-center">Video</th>
                <th className="table-head px-2 py-3 whitespace-nowrap text-center">Người báo cáo</th>
                <th className="table-head px-2 py-3 whitespace-nowrap text-center">Nội dung vi phạm</th>
                <th className="table-head px-2 py-3 whitespace-nowrap text-center">Thời gian</th>
                <th className="table-head px-2 py-3 whitespace-nowrap text-center">Trạng thái</th>
                <th className="table-head px-3 py-3  whitespace-nowrap text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {reports === null
                ? Array.from({ length: 5 }, (_, i) => (
                  <tr key={i} className="border-b border-line/60"><td colSpan={7} className="px-5 py-4"><Skeleton className="h-12" /></td></tr>
                ))
                : reports.map((r, i) => (
                  <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-surface-2/50 align-middle">
                    <td className="px-3 py-3 text-center text-subtle">{i + 1}</td>
                    <td className="px-2 py-3">
                      <div className="flex items-center justify-center gap-3 min-w-[200px]">
                        <Thumbnail src={r.video.thumbnailUrl} title={r.video.title} className="w-20 shrink-0" rounded="rounded-md" />
                        <div className="min-w-0 text-left">
                          <p className="font-semibold line-clamp-2 max-w-[180px]">{r.video.title}</p>
                          <Badge tone={VIDEO_STATUS[r.video.status]?.tone} className="mt-1">{VIDEO_STATUS[r.video.status]?.label || r.video.status}</Badge>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-[13px] text-muted">{r.reporter}</td>
                    <td className="px-2 py-3 text-center">
                      <Badge tone={REASON_TONE[r.reason]}>{r.reasonLabel}</Badge>
                      {r.description && <p className="text-xs text-muted mt-1.5 line-clamp-2 max-w-[150px] mx-auto">{r.description}</p>}
                    </td>
                    <td className="px-2 py-3 text-center text-muted whitespace-nowrap" title={formatDateTime(r.createdAt)}>{timeAgo(r.createdAt)}</td>
                    <td className="px-2 py-3 text-center"><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></td>
                    <td className="px-3 py-3">
                      {/* Nhóm nút căn giữa: hàng 1 xem xét (trung tính), hàng 2 quyết định (màu theo hành động) */}
                      <div className="mx-auto grid grid-cols-2 gap-2 w-[240px]">
                        <Button size="sm" variant="secondary" icon={IconInfo} onClick={() => setDetail(r)} className="w-full">Chi tiết</Button>
                        <Button size="sm" variant="secondary" icon={IconPlay} onClick={() => openVideo(r)} className="w-full [&>svg]:text-accent">Xem video</Button>
                        {r.status === 'PENDING' && (
                          <>
                            <Button size="sm" variant="danger" icon={IconTrash} onClick={() => startAction('resolve', r)} className="w-full">Xóa video</Button>
                            <Button size="sm" variant="success" icon={IconCheck} onClick={() => startAction('reject', r)} className="w-full">Không vi phạm</Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </section>

      {/* ---- Chi tiết báo cáo ---- */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={`Báo cáo #${detail?.id ?? ''}`} size="md"
        footer={detail && (
          <>
            <Button variant="info" icon={IconPlay} onClick={() => openVideo(detail)}>Xem video</Button>
            {actions(detail, 'md')}
          </>
        )}>
        {detail && (
          <dl className="grid grid-cols-[140px_1fr] gap-y-3 text-sm">
            <dt className="text-muted">Video</dt><dd className="font-semibold">{detail.video.title} <span className="font-mono text-xs text-subtle">({detail.video.id})</span></dd>
            <dt className="text-muted">Trạng thái video</dt><dd><Badge tone={VIDEO_STATUS[detail.video.status]?.tone}>{VIDEO_STATUS[detail.video.status]?.label || detail.video.status}</Badge></dd>
            <dt className="text-muted">Người báo cáo</dt><dd className="font-mono">{detail.reporter}</dd>
            <dt className="text-muted">Lý do</dt><dd><Badge tone={REASON_TONE[detail.reason]}>{detail.reasonLabel}</Badge></dd>
            <dt className="text-muted">Mô tả</dt><dd className="whitespace-pre-line">{detail.description || <span className="text-subtle">Không có</span>}</dd>
            <dt className="text-muted">Thời gian gửi</dt><dd>{formatDateTime(detail.createdAt)}</dd>
            <dt className="text-muted">Trạng thái</dt><dd><Badge tone={STATUS[detail.status].tone}>{STATUS[detail.status].label}</Badge></dd>
            {detail.resolvedAt && (<><dt className="text-muted">Thời gian xử lý</dt><dd>{formatDateTime(detail.resolvedAt)}</dd></>)}
            {detail.adminNote && (<><dt className="text-muted">Ghi chú quản trị</dt><dd className="whitespace-pre-line">{detail.adminNote}</dd></>)}
          </dl>
        )}
      </Modal>

      {/* ---- Xem video để xác minh (phát được cả video đã khóa) ---- */}
      <Modal open={!!watching} onClose={() => setWatching(null)} size="xl"
        title={watching?.video?.title || watching?.report.video.title || 'Xem video'}
        subtitle={watching?.video && `Kênh: ${watching.video.uploader || 'không rõ'} · Mã video: ${watching.video.id}`}
        footer={watching && (
          <>
            {watching.video?.status === 'COMPLETED' && (
              <Button variant="ghost" to={`/watch?v=${encodeURIComponent(watching.video.id)}`}>Mở trang xem video</Button>
            )}
            {actions(watching.report, 'md')}
          </>
        )}>
        {watching?.error ? (
          <EmptyState icon={IconAlert} title="Không tải được video" description={watching.error} />
        ) : watching?.video ? (
          <div>
            {watching.video.status === 'BLOCKED' && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger-fg">
                <IconAlert className="w-4 h-4" /> Video này đã bị khóa — người dùng không còn xem được.
              </div>
            )}
            <HlsPlayer src={watching.video.url} className="aspect-video rounded-xl" />
            <div className="mt-4 rounded-lg bg-surface-2 p-4 text-sm">
              <p className="font-semibold mb-1">Báo cáo: <Badge tone={REASON_TONE[watching.report.reason]}>{watching.report.reasonLabel}</Badge></p>
              {watching.report.description && <p className="text-muted">{watching.report.description}</p>}
              {watching.video.description && <p className="text-muted mt-3 line-clamp-3"><b className="text-fg">Mô tả video:</b> {watching.video.description}</p>}
            </div>
          </div>
        ) : (
          <Skeleton className="aspect-video rounded-xl" />
        )}
      </Modal>

      {/* ---- Xác nhận xử lý ---- */}
      <ConfirmModal open={!!action} onClose={() => setAction(null)} onConfirm={confirmAction} loading={busy}
        variant={action?.type === 'resolve' ? 'danger' : 'primary'}
        title={action?.type === 'resolve' ? 'Xóa (khóa) video vi phạm?' : 'Xác nhận không vi phạm?'}
        confirmText={action?.type === 'resolve' ? 'Xóa video' : 'Không vi phạm'}
        message={action?.type === 'resolve'
          ? <>Video <b className="text-fg">“{action?.report.video.title}”</b> sẽ bị ẩn khỏi hệ thống (trạng thái Bị khóa). Mọi báo cáo đang chờ của video này sẽ chuyển sang Đã xử lý.</>
          : <>Báo cáo sẽ chuyển sang Đã bác bỏ và video <b className="text-fg">“{action?.report.video.title}”</b> vẫn hiển thị bình thường.</>}>
        <Textarea label="Ghi chú của quản trị viên (không bắt buộc)" value={note} maxLength={1000}
          onChange={(e) => setNote(e.target.value)} placeholder="Lý do quyết định…" />
      </ConfirmModal>
    </div>
  );
}
