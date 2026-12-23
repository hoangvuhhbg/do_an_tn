import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getUploadStats, listFailedUploads } from '../../api/admin';
import { errorMessage } from '../../api/client';
import { formatDateTime } from '../../utils/format';
import Badge from '../../components/Badge.jsx';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import { IconAlert, IconArrowLeft, IconCheckCircle, IconClock, IconXCircle } from '../../components/icons.jsx';

/**
 * UploadStats.jsx — Thống kê upload, tỉ lệ thành công/lỗi và lịch sử upload lỗi cho Admin.
 */
export default function UploadStats() {
  usePageTitle('Upload statistics');
  const [stats, setStats] = useState(null);
  const [failedList, setFailedList] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setRefreshing(true);
    try {
      const [s, f] = await Promise.all([getUploadStats(30), listFailedUploads(50)]);
      setStats(s);
      setFailedList(f);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const maxDaily = useMemo(() => {
    if (!stats?.daily?.length) return 1;
    return Math.max(1, ...stats.daily.map((d) => d.total));
  }, [stats]);

  const finished = (stats?.completed || 0) + (stats?.failed || 0);

  return (
    <div className="page">
      <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
        <IconArrowLeft className="w-4 h-4" /> Back to admin dashboard
      </Link>

      <div className="flex items-end justify-between gap-6 mb-6">
        <div>
          <h1 className="page-title">Upload statistics</h1>
          <p className="page-subtitle">Upload volume, transcoding success/failure rates, and recent error history.</p>
        </div>
        <Button variant="secondary" onClick={load} loading={refreshing}>Refresh</Button>
      </div>

      {error ? (
        <EmptyState
          icon={IconAlert}
          title="Could not load upload statistics"
          description={error}
          action={<Button variant="secondary" onClick={load}>Retry</Button>}
        />
      ) : !stats ? (
        <div className="space-y-5">
          <Skeleton className="h-24" />
          <Skeleton className="h-36" />
          <Skeleton className="h-72" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* 4 ô số liệu chính */}
          <div className="grid grid-cols-4 gap-5">
            <StatTile label="Total uploads" value={stats.total} />
            <StatTile
              label="Completed"
              value={stats.completed}
              hint={`${stats.successRate}% success rate`}
              tone="text-success-fg"
            />
            <StatTile
              label="Failed"
              value={stats.failed}
              hint={`${stats.failureRate}% failure rate`}
              tone="text-danger-fg"
            />
            <StatTile
              label="In queue / Draft"
              value={stats.processing + stats.draft}
              hint={`${stats.processing} processing · ${stats.draft} draft`}
            />
          </div>

          {/* Thanh tỉ lệ Thành công / Lỗi */}
          <section className="card p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold">Transcoding success vs failure rate</h2>
                <p className="text-xs text-muted mt-0.5">
                  Calculated over {finished} finished uploads ({stats.completed} completed, {stats.failed} failed).
                </p>
              </div>
              <div className="flex items-center gap-4 text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5 text-success-fg">
                  <IconCheckCircle className="w-4 h-4" /> {stats.successRate}% Success
                </span>
                <span className="inline-flex items-center gap-1.5 text-danger-fg">
                  <IconXCircle className="w-4 h-4" /> {stats.failureRate}% Failed
                </span>
              </div>
            </div>

            <div className="h-3.5 w-full overflow-hidden rounded-full bg-surface-3 flex">
              {finished > 0 ? (
                <>
                  <div
                    className="h-full bg-success transition-[width] duration-300"
                    style={{ width: `${stats.successRate}%` }}
                    title={`Success: ${stats.successRate}%`}
                  />
                  <div
                    className="h-full bg-danger transition-[width] duration-300"
                    style={{ width: `${stats.failureRate}%` }}
                    title={`Failed: ${stats.failureRate}%`}
                  />
                </>
              ) : (
                <div className="h-full w-full bg-surface-3" />
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-1 text-xs text-muted">
              <span>Completed: <b className="text-fg">{stats.completed}</b></span>
              <span>·</span>
              <span>Failed: <b className="text-danger-fg">{stats.failed}</b></span>
              <span>·</span>
              <span>Processing: <b className="text-fg">{stats.processing}</b></span>
              <span>·</span>
              <span>Draft: <b className="text-fg">{stats.draft}</b></span>
              <span>·</span>
              <span>Blocked: <b className="text-fg">{stats.blocked}</b></span>
              <span>·</span>
              <span>Deleted: <b className="text-fg">{stats.deleted}</b></span>
            </div>
          </section>

          {/* Biểu đồ cột 30 ngày gần nhất */}
          <section className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Uploads in the last 30 days</h2>
              <div className="flex items-center gap-4 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-accent" /> Total</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-danger" /> Failed</span>
              </div>
            </div>
            <div className="h-44 flex items-end gap-1.5 pt-4">
              {stats.daily.map((d) => {
                const totalPct = Math.round((d.total / maxDaily) * 100);
                const failedPct = d.total > 0 ? Math.round((d.failed / maxDaily) * 100) : 0;
                return (
                  <div
                    key={d.date}
                    title={`${d.date}: ${d.total} uploads (${d.completed} completed, ${d.failed} failed)`}
                    className="flex-1 h-full flex flex-col justify-end items-center group"
                  >
                    <div className="w-full flex flex-col justify-end items-center h-full">
                      {d.total > 0 ? (
                        <div
                          className="w-full max-w-[18px] rounded-t bg-accent/85 group-hover:bg-accent relative overflow-hidden transition-all"
                          style={{ height: `${Math.max(totalPct, 6)}%` }}
                        >
                          {d.failed > 0 && (
                            <div
                              className="absolute bottom-0 inset-x-0 bg-danger"
                              style={{ height: `${Math.max(Math.round((failedPct / Math.max(totalPct, 1)) * 100), 15)}%` }}
                            />
                          )}
                        </div>
                      ) : (
                        <div className="w-full max-w-[18px] h-[2px] bg-surface-3 rounded" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[11px] text-subtle mt-2">
              <span>{stats.daily[0]?.date}</span>
              <span>{stats.daily[stats.daily.length - 1]?.date}</span>
            </div>
          </section>

          {/* Lịch sử upload lỗi */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-line">
              <div>
                <h2 className="font-semibold">Failed upload history</h2>
                <p className="text-xs text-muted mt-0.5">
                  Videos currently in FAILED status ({failedList?.length || 0} shown)
                </p>
              </div>
              <Badge tone="danger">{stats.failed} failed</Badge>
            </div>

            {!failedList || failedList.length === 0 ? (
              <div className="p-10 text-center">
                <IconCheckCircle className="w-10 h-10 mx-auto text-success" />
                <p className="mt-3 font-semibold">No failed uploads</p>
                <p className="text-sm text-muted mt-1">All uploaded videos processed without errors.</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface-2/60 text-xs font-semibold uppercase tracking-wider text-subtle">
                    <th className="py-3 px-5">Video</th>
                    <th className="py-3 px-4">Uploader</th>
                    <th className="py-3 px-4">Error reason</th>
                    <th className="py-3 px-5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {failedList.map((item) => {
                    const uploader = item.uploaderDisplayName || item.uploaderUsername || 'Unknown';
                    return (
                      <tr key={item.id} className="hover:bg-surface-2/40 transition-colors">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-sm text-fg truncate max-w-xs" title={item.title}>{item.title}</p>
                          <p className="text-[11px] font-mono text-subtle mt-0.5">ID: {item.id}</p>
                        </td>
                        <td className="py-3.5 px-4 text-sm">
                          {item.uploaderId ? (
                            <Link to={`/channel/${item.uploaderId}`} className="link font-medium">
                              {uploader}
                            </Link>
                          ) : (
                            <span className="text-muted">{uploader}</span>
                          )}
                          {item.uploaderUsername && (
                            <p className="text-xs text-subtle">@{item.uploaderUsername}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-sm text-danger-fg max-w-md">
                          <p className="line-clamp-2" title={item.failReason || ''}>
                            {item.failReason || 'No error details recorded'}
                          </p>
                        </td>
                        <td className="py-3.5 px-5 text-right text-xs text-muted whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <IconClock className="w-3.5 h-3.5" />
                            {formatDateTime(item.updatedAt || item.createdAt)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function StatTile({ label, value, hint, tone = 'text-fg' }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className={`text-3xl font-bold mt-1.5 ${tone}`}>{value}</p>
      {hint && <p className="text-xs text-muted mt-1">{hint}</p>}
    </div>
  );
}
