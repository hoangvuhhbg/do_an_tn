import { useState } from 'react';

/** Màu ba kết quả của báo cáo, đã kiểm tra phân biệt được với người mù màu. */
const PARTS = [
  { key: 'upheld', label: 'Upheld', color: '#4F46E5' },
  { key: 'rejected', label: 'Rejected', color: '#d97706' },
  { key: 'pending', label: 'Pending', color: '#0ea5a4' },
];

const Tip = ({ children, className = '', style }) => (
  <div role="tooltip" style={style}
    className={`absolute z-20 pointer-events-none whitespace-nowrap rounded-lg bg-surface border border-line shadow-pop px-3 py-2 text-xs text-left ${className}`}>
    {children}
  </div>
);

/** Bảng số liệu của biểu đồ, mở khi cần. */
function DataTable({ head, rows }) {
  return (
    <details className="mt-4 text-xs text-muted">
      <summary className="cursor-pointer w-fit hover:text-fg">Show data table</summary>
      <div className="mt-2 max-h-56 overflow-auto">
        <table className="w-full tabular-nums">
          <thead><tr>{head.map((h, i) => <th key={h} className={`py-1 font-semibold ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-t border-line/60">
                {r.map((c, i) => <td key={head[i]} className={`py-1 ${i ? 'text-right' : 'text-left'}`}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const shortDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Biểu đồ cột: số báo cáo mỗi ngày. */
export function DailyColumns({ data }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(...data.map((d) => d.count), 1);
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * Math.ceil(max / step);
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const peak = data.findIndex((d) => d.count === max);
  return (
    <div>
      <div className="relative h-52 ml-8">
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="absolute right-full mr-2 -translate-y-1/2 text-[11px] text-subtle tabular-nums">{t}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex">
          {data.map((d, i) => (
            <div key={d.date} tabIndex={0} aria-label={`${shortDate(d.date)}: ${d.count} reports`}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)} onBlur={() => setHover(null)}
              className={`relative flex-1 flex items-end justify-center px-px ${hover === i ? 'bg-surface-2' : ''}`}>
              <div className="relative w-full max-w-[24px] rounded-t bg-accent" style={{ height: `${(d.count / top) * 100}%` }}>
                {i === peak && d.count > 0 && hover !== i && (
                  <span className="absolute bottom-full inset-x-0 text-center text-[11px] font-semibold text-fg">{d.count}</span>
                )}
              </div>
              {hover === i && (
                <Tip className={i > data.length / 2 ? 'right-full mr-1' : 'left-full ml-1'} style={{ top: 8 }}>
                  <b>{d.count}</b> {d.count === 1 ? 'report' : 'reports'}<br /><span className="text-muted">{shortDate(d.date)}</span>
                </Tip>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="flex ml-8 mt-2 text-[11px] text-subtle">
        {data.map((d, i) => (
          <span key={d.date} className="flex-1 relative h-4">
            {(data.length - 1 - i) % 5 === 0 && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{shortDate(d.date)}</span>}
          </span>
        ))}
      </div>
      <DataTable head={['Date', 'Reports']} rows={data.map((d) => [shortDate(d.date), d.count])} />
    </div>
  );
}

/** Thanh ngang chia phần đúng / sai / đang chờ. renderLabel cho phép tên là link. */
export function OutcomeBars({ data, firstColumn, renderLabel = (d) => d.label }) {
  const [hover, setHover] = useState(null);
  const total = (d) => d.upheld + d.rejected + d.pending;
  const max = Math.max(...data.map(total), 1);
  return (
    <div>
      <div className="flex gap-4 mb-4 text-xs text-muted">
        {PARTS.map((p) => (
          <span key={p.key} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: p.color }} />{p.label}
          </span>
        ))}
      </div>
      <ul className="space-y-3">
        {data.map((d) => (
          <li key={d.key} className="text-sm">
            <div className="truncate mb-1">{renderLabel(d)}</div>
            <div className="relative flex items-center gap-2" tabIndex={0}
              aria-label={`${d.label}: ${PARTS.map((p) => `${d[p.key]} ${p.label}`).join(', ')}`}
              onMouseEnter={() => setHover(d.key)} onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(d.key)} onBlur={() => setHover(null)}>
              <div className="flex gap-0.5 h-4 [&>*:last-child]:rounded-r" style={{ width: `${(total(d) / max) * 88}%` }}>
                {PARTS.filter((p) => d[p.key] > 0).map((p) => (
                  <span key={p.key} style={{ flex: d[p.key], background: p.color }} />
                ))}
              </div>
              <span className="text-xs font-semibold tabular-nums">{total(d)}</span>
              {hover === d.key && (
                <Tip className="left-0 top-full mt-1">
                  {PARTS.map((p) => (
                    <div key={p.key} className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-sm" style={{ background: p.color }} />
                      <b className="tabular-nums">{d[p.key]}</b><span className="text-muted">{p.label}</span>
                    </div>
                  ))}
                </Tip>
              )}
            </div>
          </li>
        ))}
      </ul>
      <DataTable head={[firstColumn, ...PARTS.map((p) => p.label)]} rows={data.map((d) => [d.label, d.upheld, d.rejected, d.pending])} />
    </div>
  );
}

/** Thanh ngang một màu: số lần báo cáo sai của từng người. */
export function ReporterBars({ data, renderLabel }) {
  const max = Math.max(...data.map((d) => d.rejected), 1);
  return (
    <div>
      <ul className="space-y-3">
        {data.map((d) => (
          <li key={d.id} className="text-sm">
            <div className="flex items-center gap-2 mb-1">{renderLabel(d)}</div>
            <div className="flex items-center gap-2"
              title={`${d.rejected} rejected (${d.abusive} marked as abuse), ${d.upheld} upheld`}>
              <div className="h-4 rounded-r" style={{ width: `${(d.rejected / max) * 88}%`, background: PARTS[1].color }} />
              <span className="text-xs font-semibold tabular-nums">{d.rejected}</span>
            </div>
          </li>
        ))}
      </ul>
      <DataTable head={['Reporter', 'Rejected', 'Abuse', 'Upheld']} rows={data.map((d) => [d.username, d.rejected, d.abusive, d.upheld])} />
    </div>
  );
}
