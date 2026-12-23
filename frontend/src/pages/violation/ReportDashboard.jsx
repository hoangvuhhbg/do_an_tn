import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { getReportStats } from '../../api/admin';
import { errorMessage } from '../../api/client';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import { DailyColumns, OutcomeBars, ReporterBars } from '../../components/admin/Charts.jsx';
import { IconAlert, IconArrowLeft } from '../../components/icons.jsx';

function formatHours(h) {
  if (h == null) return '–';
  if (h < 1) return `${Math.round(h * 60)} min`;
  return h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} days`;
}

/** Thống kê báo cáo vi phạm 30 ngày gần nhất (quyết định C9). */
export default function ReportDashboard() {
  usePageTitle('Report statistics');
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    getReportStats().then(setStats).catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, []);

  const empty = <p className="text-sm text-muted py-8 text-center">No data in this period.</p>;
  return (
    <div className="page">
      <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
        <IconArrowLeft className="w-4 h-4" /> Back to admin dashboard
      </Link>
      <h1 className="page-title">Report statistics</h1>
      <p className="page-subtitle mb-6">Violation reports in the last 30 days.</p>
      {error ? (
        <EmptyState icon={IconAlert} title="Could not load statistics" description={error}
          action={<Button variant="secondary" onClick={load}>Retry</Button>} />
      ) : !stats ? (
        <div className="space-y-5"><Skeleton className="h-24" /><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-4 gap-5">
            <Tile label="Pending now" value={stats.pending} to="/admin/reports" />
            <Tile label="Handled" value={stats.handled} />
            <Tile label="Rejection rate" value={stats.rejectedPercent == null ? '–' : `${stats.rejectedPercent}%`} />
            <Tile label="Average handling time" value={formatHours(stats.avgHandleHours)} />
          </div>
          <Panel title="Reports per day"><DailyColumns data={stats.daily} /></Panel>
          <div className="grid grid-cols-3 gap-5 items-start">
            <Panel title="Reports by reason"><OutcomeBars data={stats.reasons} firstColumn="Reason" /></Panel>
            <Panel title="Top false reporters" action={<Link to="/admin/reporters" className="link text-sm font-semibold">View all</Link>}>
              {stats.topReporters.length === 0 ? empty : (
                <ReporterBars data={stats.topReporters} renderLabel={(r) => (
                  <>
                    <span className="text-muted">#{r.rank}</span>
                    <Link to={`/admin/reports?status=&reporter=${r.id}`} className="link truncate">{r.username}</Link>
                  </>
                )} />
              )}
            </Panel>
            <Panel title="Most reported channels">
              {stats.topChannels.length === 0 ? empty : (
                <OutcomeBars data={stats.topChannels} firstColumn="Channel"
                  renderLabel={(c) => <Link to={`/channel/${c.key}`} className="link">{c.label}</Link>} />
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({ label, value, to }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="text-3xl font-bold mt-1.5">{value}</p>
    </>
  );
  return to ? <Link to={to} className="card p-5 hover:border-accent/40 transition-colors">{body}</Link> : <div className="card p-5">{body}</div>;
}

function Panel({ title, action, children }) {
  return (
    <section className="card p-5 min-w-0">
      <div className="flex items-center justify-between mb-4"><h2 className="font-semibold">{title}</h2>{action}</div>
      {children}
    </section>
  );
}
