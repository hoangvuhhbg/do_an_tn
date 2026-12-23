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
import ReporterTags, { alertLines } from '../../components/admin/ReporterTags.jsx';
import { formatDateTime, timeAgo } from '../../utils/format';

const TABS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: '', label: 'All' },
];
const ORDINAL = new Intl.PluralRules('en-US', { type: 'ordinal' });
const ordinal = (n) => `${n}${{ one: 'st', two: 'nd', few: 'rd', other: 'th' }[ORDINAL.select(n)]}`;
const REASON_TONE = { COPYRIGHT: 'danger', NOT_FOR_CHILDREN: 'purple', VIOLENCE: 'warning', SPAM: 'info', OTHER: 'neutral' };
const STATUS = {
  PENDING: { label: 'Pending', tone: 'warning' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'neutral' },
};
const VIDEO_STATUS = {
  COMPLETED: { label: 'Visible', tone: 'success' },
  BLOCKED: { label: 'Blocked', tone: 'danger' },
  DELETED: { label: 'Deleted by owner', tone: 'neutral' },
  PENDING: { label: 'Pending', tone: 'neutral' },
  PROCESSING: { label: 'Processing', tone: 'neutral' },
  FAILED: { label: 'Failed', tone: 'neutral' },
};

/**
 * Danh sách báo cáo vi phạm. Mỗi dòng xem được chi tiết, xem video để xác minh,
 * rồi khóa video hoặc bác bỏ báo cáo.
 */
export default function ReportManagement() {
  usePageTitle('Violation reports');
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'PENDING';
  const reporterId = params.get('reporter');
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [watching, setWatching] = useState(null); // { report, video?, error? }
  const [action, setAction] = useState(null);     // { type: 'resolve' | 'reject', report }
  const [note, setNote] = useState('');
  const [abusive, setAbusive] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setReports(null);
    setError('');
    listViolations(status, reporterId).then(setReports).catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, [status, reporterId]);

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
    setAbusive(false);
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
        await rejectViolation(report.id, note.trim() || null, abusive);
        toast.success(abusive ? 'Report rejected and marked as abuse.' : 'Report rejected, the video is unchanged.');
      }
      setAction(null);
      setDetail(null);
      setWatching(null);
      load(); // khóa video làm đổi nhiều báo cáo cùng video nên tải lại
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

  function openTab(value) {
    const next = {};
    if (value !== 'PENDING') next.status = value;
    if (reporterId) next.reporter = reporterId;
    setParams(next, { replace: true });
  }

  // Báo trước hậu quả khi đánh dấu lạm dụng
  const alerts = action?.report.alerts;
  const markNumber = (alerts?.reporter.abuseMarks ?? 0) + 1;
  const willSuspend = alerts && markNumber >= alerts.abuseLimit;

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
          <button key={t.value} onClick={() => openTab(t.value)}
            className={`px-4 h-9 rounded-lg text-sm font-medium transition-colors
              ${status === t.value ? 'bg-surface-3 text-fg shadow' : 'text-muted hover:text-fg'}`}>
            {t.label}
            {status === t.value && reports && <span className="ml-2 text-xs text-accent-hover">{reports.length}</span>}
          </button>
        ))}
      </div>

      {reporterId && (
        <div className="flex items-center gap-3 mb-4 text-sm">
          <span>Showing reports from <b className="font-mono">{reports?.[0]?.reporter ?? `user ${reporterId}`}</b></span>
          <button className="link font-semibold" onClick={() => setParams(status === 'PENDING' ? {} : { status }, { replace: true })}>Show everyone</button>
        </div>
      )}

      <section className="card overflow-x-auto">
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
                    <td className="px-2 py-3 text-center">
                      <span className="font-mono text-[13px] text-muted">{r.reporter}</span>
                      {r.alerts && <ReporterTags alerts={r.alerts} className="items-center mt-1.5" />}
                    </td>
                    <td className="px-2 py-3 text-center">
                      <Badge tone={REASON_TONE[r.reason]}>{r.reasonLabel}</Badge>
                      {r.description && <p className="text-xs text-muted mt-1.5 line-clamp-2 max-w-[150px] mx-auto">{r.description}</p>}
                      {r.status === 'PENDING' && alertLines(r.alerts).map((line) => (
                        <p key={line} className="flex gap-1 text-left text-xs text-warning-fg mt-1.5 max-w-[190px] mx-auto">
                          <IconAlert className="w-3.5 h-3.5 shrink-0 mt-px" /> {line}
                        </p>
                      ))}
                    </td>
                    <td className="px-2 py-3 text-center text-muted whitespace-nowrap" title={formatDateTime(r.createdAt)}>{timeAgo(r.createdAt)}</td>
                    <td className="px-2 py-3 text-center"><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                      {r.abusive && <Badge tone="danger" className="mt-1.5">Abuse</Badge>}
                    </td>
                    <td className="px-3 py-3">
                      {/* Hàng trên là nút xem, hàng dưới là nút xử lý; màn hình hẹp thì xếp một cột */}
                      <div className="mx-auto grid gap-2 w-[140px] min-[1440px]:grid-cols-2 min-[1440px]:w-[280px]">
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

      {/* Chi tiết báo cáo */}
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

      {/* Xem video để xác minh, kể cả video đã khóa */}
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

      {/* Xác nhận xử lý */}
      <ConfirmModal open={!!action} onClose={() => setAction(null)} onConfirm={confirmAction} loading={busy}
        variant={action?.type === 'resolve' ? 'danger' : 'primary'}
        title={action?.type === 'resolve' ? 'Remove (block) this video?' : 'Confirm no violation?'}
        confirmText={action?.type === 'resolve' ? 'Remove video' : 'No violation'}
        message={action?.type === 'resolve'
          ? <>Video <b className="text-fg">“{action?.report.video.title}”</b> will be hidden from the platform (Blocked status). All pending reports on this video will be marked Resolved.</>
          : <>The report will be marked Rejected and video <b className="text-fg">“{action?.report.video.title}”</b> stays visible.</>}>
        <Textarea label="Admin note (optional)" value={note} maxLength={1000}
          onChange={(e) => setNote(e.target.value)} placeholder="Reason for your decision…" />
        {action?.type === 'reject' && (
          <div>
            <label className="flex items-start gap-2.5 text-sm cursor-pointer">
              <input type="checkbox" checked={abusive} onChange={(e) => setAbusive(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#4F46E5]" />
              <span><b>Mark as abuse</b><br /><span className="text-muted">The user reported falsely on purpose. Leave unchecked for an honest mistake.</span></span>
            </label>
            {abusive && alerts && (
              <p className={`mt-3 rounded-lg border px-3 py-2 text-sm ${willSuspend ? 'border-danger/30 bg-danger/10 text-danger-fg' : 'border-warning/30 bg-warning/10 text-warning-fg'}`}>
                This is the {ordinal(markNumber)} abuse mark for <b className="font-mono">{action.report.reporter}</b> in 30 days.{' '}
                {willSuspend ? `They will be unable to report for ${alerts.suspendDays} days.` : `At ${alerts.abuseLimit} marks they cannot report for ${alerts.suspendDays} days.`}
              </p>
            )}
          </div>
        )}
      </ConfirmModal>
    </div>
  );
}
