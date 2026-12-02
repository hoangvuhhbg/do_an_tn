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
  IconAlert, IconCheckCircle, IconChevronRight, IconClock, IconFlag, IconLogout, IconUsers, IconVideo, IconXCircle,
} from '../../components/icons.jsx';
import { timeAgo } from '../../utils/format';

/**
 * AdminHome.jsx — trang chủ quản trị viên.
 * btnReportManagement → nút/ thẻ "Quản lý báo cáo vi phạm"; btnLogout → nút Đăng xuất (và menu avatar).
 * Ẩn: admin → user trong AuthContext (giải mã từ JWT).
 */
export default function AdminHome() {
  usePageTitle('Quản trị');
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
          <p className="text-sm font-semibold text-accent uppercase tracking-wider">Bảng điều khiển quản trị</p>
          <h1 className="page-title mt-1">Xin chào, {user?.username}!</h1>
          <p className="page-subtitle">Theo dõi và xử lý các báo cáo vi phạm nội dung trên VideoHub.</p>
        </div>
        <Button variant="secondary" icon={IconLogout} onClick={logout}>Đăng xuất</Button>
      </div>

      <div className="grid grid-cols-3 gap-5">
        <StatCard icon={IconClock} tone="text-warning bg-warning/10" label="Chờ xử lý" value={reports && count('PENDING')} to="/admin/reports?status=PENDING" />
        <StatCard icon={IconCheckCircle} tone="text-success bg-success/10" label="Đã xử lý (video bị khóa)" value={reports && count('RESOLVED')} to="/admin/reports?status=RESOLVED" />
        <StatCard icon={IconXCircle} tone="text-muted bg-surface-3" label="Đã bác bỏ" value={reports && count('REJECTED')} to="/admin/reports?status=REJECTED" />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-6 mt-8">
        <section className="card">
          <div className="flex items-center justify-between px-6 py-4 border-b border-line">
            <h2 className="font-semibold">Báo cáo mới cần xử lý</h2>
            <Link to="/admin/reports" className="link text-sm font-semibold">Quản lý báo cáo vi phạm →</Link>
          </div>
          {reports === null ? (
            <div className="p-6 space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : error ? (
            <div className="p-10 text-center">
              <IconAlert className="w-10 h-10 mx-auto text-danger" />
              <p className="mt-3 font-semibold">Không tải được danh sách báo cáo</p>
              <p className="text-sm text-muted mt-1">Kiểm tra kết nối rồi thử lại.</p>
              <Button className="mt-4" variant="secondary" onClick={() => { setReports(null); setRetry((n) => n + 1); }}>Thử lại</Button>
            </div>
          ) : pending.length === 0 ? (
            <div className="p-10 text-center">
              <IconCheckCircle className="w-10 h-10 mx-auto text-success" />
              <p className="mt-3 font-semibold">Không còn báo cáo nào chờ xử lý</p>
              <p className="text-sm text-muted mt-1">Tuyệt vời! Nền tảng đang sạch sẽ.</p>
            </div>
          ) : (
            <ul>
              {pending.map((r) => (
                <li key={r.id}>
                  <Link to="/admin/reports?status=PENDING" className="flex items-center gap-4 px-6 py-3.5 border-b border-line/60 last:border-0 hover:bg-surface-2/60">
                    <Thumbnail src={r.video?.thumbnailUrl} title={r.video?.title} className="w-28 shrink-0" rounded="rounded-md" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{r.video?.title}</p>
                      <p className="text-xs text-muted mt-0.5">bởi <span className="font-mono">{r.reporter}</span> · {timeAgo(r.createdAt)}</p>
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
          <Link to="/admin/reports" className="block card p-5 hover:border-accent/50 transition-colors">
            <div className="flex items-center gap-3">
              <span className="grid place-items-center w-10 h-10 rounded-lg bg-accent-soft text-accent"><IconFlag /></span>
              <div>
                <p className="font-semibold">Quản lý báo cáo vi phạm</p>
                <p className="text-xs text-muted">Xem video bị báo cáo, khóa hoặc bác bỏ</p>
              </div>
            </div>
          </Link>
          <ComingSoon icon={IconVideo} title="Quản lý video" desc="Danh sách toàn bộ video trên hệ thống" />
          <ComingSoon icon={IconUsers} title="Quản lý người dùng" desc="Tài khoản, phân quyền, khóa tài khoản" />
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

function ComingSoon({ icon: Icon, title, desc }) {
  return (
    <div className="card p-5 bg-surface-2 border-dashed shadow-none">
      <div className="flex items-center gap-3">
        <span className="grid place-items-center w-10 h-10 rounded-lg bg-surface-3 text-muted"><Icon /></span>
        <div className="flex-1">
          <p className="font-semibold">{title}</p>
          <p className="text-xs text-muted">{desc}</p>
        </div>
        <Badge>Sắp ra mắt</Badge>
      </div>
    </div>
  );
}
