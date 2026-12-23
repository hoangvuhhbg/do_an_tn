import usePageTitle from '../../hooks/usePageTitle.js';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { listViolations } from '../../api/admin';
import Button from '../../components/Button.jsx';
import Badge from '../../components/Badge.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import Thumbnail from '../../components/Thumbnail.jsx';
import {
  IconAlert, IconCheckCircle, IconChevronRight, IconClock, IconChart, IconFlag, IconLogout, IconUpload, IconUsers, IconVideo, IconXCircle,
} from '../../components/icons.jsx';
import { timeAgo } from '../../utils/format';

/**
 * Trang chủ quản trị viên. btnReportManagement trong thiết kế là thẻ "Quản lý báo cáo vi phạm",
 * btnLogout là nút Sign out.
 */
export default function AdminHome() {
  usePageTitle('Admin');
  const { user, logout } = useAuth();
  const [reports, setReports] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setError(false);
    listViolations().then(setReports).catch(() => { setReports([]); setError(true); });
  }, [retry]);

  const count = (s) => reports?.filter((r) => r.status === s).length ?? 0;
  const pending = reports?.filter((r) => r.status === 'PENDING').slice(0, 5) || [];

  return (
    <div className="page">
      <div className="flex items-start justify-between gap-6 mb-8">
        <div>
          <p className="text-sm font-semibold text-accent uppercase tracking-wider">Admin dashboard</p>
          <h1 className="page-title mt-1">Welcome, {user?.username}!</h1>
          <p className="page-subtitle">Monitor and handle content violation reports on VideoHub.</p>
        </div>
        <Button variant="secondary" icon={IconLogout} onClick={logout}>Sign out</Button>
      </div>

      <div className="grid grid-cols-3 gap-5">
        <StatCard icon={IconClock} tone="text-warning bg-warning/10" label="Pending" value={reports && count('PENDING')} to="/admin/reports?status=PENDING" />
        <StatCard icon={IconCheckCircle} tone="text-success bg-success/10" label="Resolved (video blocked)" value={reports && count('RESOLVED')} to="/admin/reports?status=RESOLVED" />
        <StatCard icon={IconXCircle} tone="text-muted bg-surface-3" label="Rejected" value={reports && count('REJECTED')} to="/admin/reports?status=REJECTED" />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-6 mt-8">
        <section className="card">
          <div className="flex items-center justify-between px-6 py-4 border-b border-line">
            <h2 className="font-semibold">New reports to review</h2>
            <Link to="/admin/reports" className="link text-sm font-semibold">Manage violation reports →</Link>
          </div>
          {reports === null ? (
            <div className="p-6 space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : error ? (
            <div className="p-10 text-center">
              <IconAlert className="w-10 h-10 mx-auto text-danger" />
              <p className="mt-3 font-semibold">Could not load reports</p>
              <p className="text-sm text-muted mt-1">Check your connection and try again.</p>
              <Button className="mt-4" variant="secondary" onClick={() => { setReports(null); setRetry((n) => n + 1); }}>Retry</Button>
            </div>
          ) : pending.length === 0 ? (
            <div className="p-10 text-center">
              <IconCheckCircle className="w-10 h-10 mx-auto text-success" />
              <p className="mt-3 font-semibold">No pending reports</p>
              <p className="text-sm text-muted mt-1">Great! The platform is clean.</p>
            </div>
          ) : (
            <ul>
              {pending.map((r) => (
                <li key={r.id}>
                  <Link to="/admin/reports?status=PENDING" className="flex items-center gap-4 px-6 py-3.5 border-b border-line/60 last:border-0 hover:bg-surface-2/60">
                    <Thumbnail src={r.video?.thumbnailUrl} title={r.video?.title} className="w-28 shrink-0" rounded="rounded-md" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{r.video?.title}</p>
                      <p className="text-xs text-muted mt-0.5">by <span className="font-mono">{r.reporter}</span> · {timeAgo(r.createdAt)}</p>
                    </div>
                    <Badge tone="warning">{r.reasonLabel}</Badge>
                    <IconChevronRight className="w-4 h-4 text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-4">
          <LinkCard to="/admin/reports" icon={IconFlag} title="Manage violation reports" desc="Review reported videos, block or reject" />
          <LinkCard to="/admin/dashboard" icon={IconChart} title="Report statistics" desc="Charts for the last 30 days" />
          <LinkCard to="/admin/uploads" icon={IconUpload} title="Upload statistics" desc="Success/failure rates and failed upload history" />
          <LinkCard to="/admin/reporters" icon={IconAlert} title="False reporters" desc="Ranking of users with the most rejected reports" />
          <PlannedCard icon={IconVideo} title="Video management" desc="All videos on the platform" />
          <PlannedCard icon={IconUsers} title="User management" desc="Accounts, roles, account bans" />
        </section>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, tone, label, value, to }) {
  return (
    <Link to={to} className="card p-5 flex items-center gap-4 hover:border-accent/40 transition-colors">
      <span className={`grid place-items-center w-12 h-12 rounded-xl ${tone}`}><Icon className="w-6 h-6" /></span>
      <div>
        {value == null ? <Skeleton className="h-8 w-12" /> : <p className="text-3xl font-bold leading-none">{value}</p>}
        <p className="text-sm text-muted mt-1.5">{label}</p>
      </div>
    </Link>
  );
}

function LinkCard({ to, icon: Icon, title, desc }) {
  return (
    <Link to={to} className="block card p-5 hover:border-accent/50 transition-colors">
      <div className="flex items-center gap-3">
        <span className="grid place-items-center w-10 h-10 rounded-lg bg-accent-soft text-accent"><Icon /></span>
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-xs text-muted">{desc}</p>
        </div>
      </div>
    </Link>
  );
}

/** Chức năng chưa làm: chỉ hiển thị, không bấm được. */
function PlannedCard({ icon: Icon, title, desc }) {
  return (
    <div className="card p-5 bg-surface-2 border-dashed shadow-none">
      <div className="flex items-center gap-3">
        <span className="grid place-items-center w-10 h-10 rounded-lg bg-surface-3 text-muted"><Icon /></span>
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          <p className="text-xs text-muted">{desc}</p>
        </div>
      </div>
    </div>
  );
}
