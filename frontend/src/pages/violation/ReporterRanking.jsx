import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import usePageTitle from '../../hooks/usePageTitle.js';
import { listFalseReporters } from '../../api/admin';
import { errorMessage } from '../../api/client';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import Skeleton from '../../components/Skeleton.jsx';
import { AbuseBadge } from '../../components/admin/ReporterTags.jsx';
import { IconAlert, IconArrowLeft, IconCheckCircle } from '../../components/icons.jsx';

const HEAD = ['Rank', 'Reporter', 'Rejected', 'Marked as abuse', 'Upheld', 'False rate', 'Status'];

/** Xếp hạng người báo cáo sai nhiều nhất trong 30 ngày (quyết định C9), chỉ ADMIN xem. */
export default function ReporterRanking() {
  usePageTitle('False reporters');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setRows(null);
    setError('');
    listFalseReporters().then(setRows).catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, []);

  return (
    <div className="page">
      <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg mb-4">
        <IconArrowLeft className="w-4 h-4" /> Back to admin dashboard
      </Link>
      <h1 className="page-title">False reporters</h1>
      <p className="page-subtitle mb-6">
        Users with at least 3 rejected reports and a false rate of 50% or more in the last 30 days. For reference only: always review the video itself.
      </p>
      <section className="card overflow-hidden">
        {error ? (
          <EmptyState icon={IconAlert} title="Could not load the ranking" description={error}
            action={<Button variant="secondary" onClick={load}>Retry</Button>} />
        ) : rows?.length === 0 ? (
          <EmptyState icon={IconCheckCircle} title="No false reporters" description="Nobody meets the conditions in the last 30 days." />
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-surface-2/40">
              <tr>{HEAD.map((h) => <th key={h} className="table-head px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows === null
                ? [0, 1, 2].map((i) => <tr key={i}><td colSpan={HEAD.length} className="px-4 py-3"><Skeleton className="h-8" /></td></tr>)
                : rows.map((r) => (
                  <tr key={r.id} className="border-b border-line/60 last:border-0 hover:bg-surface-2/50 tabular-nums">
                    <td className="px-4 py-3 font-bold">#{r.rank}</td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/reports?status=&reporter=${r.id}`} className="link font-mono text-[13px]">{r.username}</Link>
                    </td>
                    <td className="px-4 py-3 font-semibold">{r.rejected}</td>
                    <td className="px-4 py-3">{r.abusive}</td>
                    <td className="px-4 py-3">{r.upheld}</td>
                    <td className="px-4 py-3">{r.wrongPercent}%</td>
                    <td className="px-4 py-3">{r.suspendedUntil ? <AbuseBadge reporter={r} /> : <span className="text-muted">Can report</span>}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
