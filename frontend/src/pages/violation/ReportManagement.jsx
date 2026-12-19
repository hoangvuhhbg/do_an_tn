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
  { value: 'PENDING', label: 'Pending' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: '', label: 'All' },
];
const REASON_TONE = { COPYRIGHT: 'danger', NOT_FOR_CHILDREN: 'purple', VIOLENCE: 'warning', SPAM: 'info', OTHER: 'neutral' };
const STATUS = {
  PENDING: { label: 'Pending', tone: 'warning' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'neutral' },
};
const VIDEO_STATUS = {
  COMPLETED: { label: 'Visible', tone: 'success' },
  BLOCKED: { label: 'Blocked', tone: 'danger' },
  PENDING: { label: 'Pending', tone: 'neutral' },
  PROCESSING: { label: 'Processing', tone: 'neutral' },
  FAILED: { label: 'Failed', tone: 'neutral' },
};

/**
 * ReportManagement.jsx — danh sách báo cáo vi phạm (reportList → bảng, btnBack → "Back to admin dashboard").
 * Mỗi ReportItem: Chi tiết, Xem video (để xác thực vi phạm — vai trò WatchVideo trong sơ đồ tuần tự),
 * Xóa video (= khóa video, quyết định C4), Không vi phạm (C5).
 */
export default function ReportManagement() {
  usePageTitle('Violation reports');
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
        toast.success(`Blocked video “${report.video.title}”. Its pending reports were marked as resolved.`);
      } else {
        await rejectViolation(report.id, note.trim() || null);
        toast.success('Report rejected, the video is unchanged.');
      }
      setAction(null);
      setDetail(null);
      setWatching(null);
      load(); // resolve ảnh hưởng nhiều báo cáo cùng video → tải lại
    } catch (e) {
      toast.error(errorMessage(e, { 409: 'This report has already been handled.' }));
      if (e.response?.status === 409) { setAction(null); load(); }
    } finally {
      setBusy(false);
    }
  }

  const actions = (r, size = 'sm') => (r.status === 'PENDING' ? (
    <>
      <Button size={size} variant="danger" icon={IconTrash} onClick={() => startAction('resolve', r)}>Remove video</Button>
      <Button size={size} variant="success" icon={IconCheck} onClick={() => startAction('reject', r)}>No violation</Button>
    </>
  ) : null);

  return (
    <div className="page">
      <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
        <IconArrowLeft className="w-4 h-4" /> Back to admin dashboard
      </Link>
      <div className="flex items-end justify-between gap-6 mb-6">
        <div>
          <h1 className="page-title">Violation reports</h1>
          <p className="page-subtitle">Watch the reported video to verify it, then block the video or reject the report.</p>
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
          <EmptyState icon={IconAlert} title="Could not load reports" description={error}
            action={<Button variant="secondary" onClick={load}>Retry</Button>} />
        ) : reports && reports.length === 0 ? (
          <EmptyState icon={IconCheckCircle} title={status === 'PENDING' ? 'No pending reports' : 'No reports'}
            description={status === 'PENDING' ? 'All violation reports have been handled.' : 'There are no reports with this status.'} />
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-surface-2/40">
              <tr>
                <th className="table-head px-3 py-3 w-10 text-center">#</th>
                <th className="table-head px-2 py-3 text-center">Video</th>
                <th className="table-head px-2 py-3 whitespace-nowrap text-center">Reporter</th>
                <th className="table-head px-2 py-3 whitespace-nowrap text-center">Violation</th>
                <th className="table-head px-2 py-3 whitespace-nowrap text-center">Time</th>
                <th className="table-head px-2 py-3 whitespace-nowrap text-center">Status</th>
                <th className="table-head px-3 py-3  whitespace-nowrap text-center">Actions</th>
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
                      <div className="mx-auto grid grid-cols-2 gap-2 w-[280px]">
                        <Button size="sm" variant="secondary" icon={IconInfo} onClick={() => setDetail(r)} className="w-full">Details</Button>
                        <Button size="sm" variant="secondary" icon={IconPlay} onClick={() => openVideo(r)} className="w-full [&>svg]:text-accent">Watch video</Button>
                        {r.status === 'PENDING' && (
                          <>
                            <Button size="sm" variant="danger" icon={IconTrash} onClick={() => startAction('resolve', r)} className="w-full">Remove video</Button>
                            <Button size="sm" variant="success" icon={IconCheck} onClick={() => startAction('reject', r)} className="w-full">No violation</Button>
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
      <Modal open={!!detail} onClose={() => setDetail(null)} title={`Report #${detail?.id ?? ''}`} size="md"
        footer={detail && (
          <>
            <Button variant="info" icon={IconPlay} onClick={() => openVideo(detail)}>Watch video</Button>
            {actions(detail, 'md')}
          </>
        )}>
        {detail && (
          <dl className="grid grid-cols-[140px_1fr] gap-y-3 text-sm">
            <dt className="text-muted">Video</dt><dd className="font-semibold">{detail.video.title} <span className="font-mono text-xs text-subtle">({detail.video.id})</span></dd>
            <dt className="text-muted">Video status</dt><dd><Badge tone={VIDEO_STATUS[detail.video.status]?.tone}>{VIDEO_STATUS[detail.video.status]?.label || detail.video.status}</Badge></dd>
            <dt className="text-muted">Reporter</dt><dd className="font-mono">{detail.reporter}</dd>
            <dt className="text-muted">Reason</dt><dd><Badge tone={REASON_TONE[detail.reason]}>{detail.reasonLabel}</Badge></dd>
            <dt className="text-muted">Description</dt><dd className="whitespace-pre-line">{detail.description || <span className="text-subtle">None</span>}</dd>
            <dt className="text-muted">Submitted at</dt><dd>{formatDateTime(detail.createdAt)}</dd>
            <dt className="text-muted">Status</dt><dd><Badge tone={STATUS[detail.status].tone}>{STATUS[detail.status].label}</Badge></dd>
            {detail.resolvedAt && (<><dt className="text-muted">Handled at</dt><dd>{formatDateTime(detail.resolvedAt)}</dd></>)}
            {detail.adminNote && (<><dt className="text-muted">Admin note</dt><dd className="whitespace-pre-line">{detail.adminNote}</dd></>)}
          </dl>
        )}
      </Modal>

      {/* ---- Xem video để xác minh (phát được cả video đã khóa) ---- */}
      <Modal open={!!watching} onClose={() => setWatching(null)} size="xl"
        title={watching?.video?.title || watching?.report.video.title || 'Watch video'}
        subtitle={watching?.video && `Channel: ${watching.video.uploader || 'unknown'} · Video ID: ${watching.video.id}`}
        footer={watching && (
          <>
            {watching.video?.status === 'COMPLETED' && (
              <Button variant="ghost" to={`/watch?v=${encodeURIComponent(watching.video.id)}`}>Open watch page</Button>
            )}
            {actions(watching.report, 'md')}
          </>
        )}>
        {watching?.error ? (
          <EmptyState icon={IconAlert} title="Could not load the video" description={watching.error} />
        ) : watching?.video ? (
          <div>
            {watching.video.status === 'BLOCKED' && (
              <div className="mb-4 flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger-fg">
                <IconAlert className="w-4 h-4" /> This video is blocked — users can no longer watch it.
              </div>
            )}
            <HlsPlayer src={watching.video.url} className="aspect-video rounded-xl" />
            <div className="mt-4 rounded-lg bg-surface-2 p-4 text-sm">
              <p className="font-semibold mb-1">Report: <Badge tone={REASON_TONE[watching.report.reason]}>{watching.report.reasonLabel}</Badge></p>
              {watching.report.description && <p className="text-muted">{watching.report.description}</p>}
              {watching.video.description && <p className="text-muted mt-3 line-clamp-3"><b className="text-fg">Video description:</b> {watching.video.description}</p>}
            </div>
          </div>
        ) : (
          <Skeleton className="aspect-video rounded-xl" />
        )}
      </Modal>

      {/* ---- Xác nhận xử lý ---- */}
      <ConfirmModal open={!!action} onClose={() => setAction(null)} onConfirm={confirmAction} loading={busy}
        variant={action?.type === 'resolve' ? 'danger' : 'primary'}
        title={action?.type === 'resolve' ? 'Remove (block) this video?' : 'Confirm no violation?'}
        confirmText={action?.type === 'resolve' ? 'Remove video' : 'No violation'}
        message={action?.type === 'resolve'
          ? <>Video <b className="text-fg">“{action?.report.video.title}”</b> will be hidden from the platform (Blocked status). All pending reports on this video will be marked Resolved.</>
          : <>The report will be marked Rejected and video <b className="text-fg">“{action?.report.video.title}”</b> stays visible.</>}>
        <Textarea label="Admin note (optional)" value={note} maxLength={1000}
          onChange={(e) => setNote(e.target.value)} placeholder="Reason for your decision…" />
      </ConfirmModal>
    </div>
  );
}
