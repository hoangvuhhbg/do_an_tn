import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { IconClock, IconDashboard, IconFlag, IconHome, IconPlaylist, IconThumbUp, IconAlert, IconChart, IconUpload, IconUsers, IconVideo } from '../components/icons.jsx';

/**
 * Thanh bên. Muốn thêm mục thì thêm vào NAV.
 * "Của bạn" cần đăng nhập, "Quản trị" chỉ ADMIN thấy.
 */
const NAV = [
  {
    items: [
      { to: '/', label: 'Home', icon: IconHome, end: true },
      { to: '/playlists', label: 'Playlists', icon: IconPlaylist },
    ],
  },
  {
    title: 'You',
    authOnly: true,
    items: [
      { to: '/history', label: 'History', icon: IconClock },
      { to: '/liked', label: 'Liked videos', icon: IconThumbUp },
      { to: '/subscriptions', label: 'Subscriptions', icon: IconUsers },
      { to: '/my-videos', label: 'My videos', icon: IconVideo },
    ],
  },
  {
    title: 'Admin',
    adminOnly: true,
    items: [
      { to: '/admin', label: 'Dashboard', icon: IconDashboard, end: true },
      { to: '/admin/reports', label: 'Violation reports', icon: IconFlag },
      { to: '/admin/dashboard', label: 'Report statistics', icon: IconChart },
      { to: '/admin/uploads', label: 'Upload statistics', icon: IconUpload },
      { to: '/admin/reporters', label: 'False reporters', icon: IconAlert },
    ],
  },
];

export default function Sidebar({ collapsed }) {
  const { isAdmin, isAuthenticated } = useAuth();
  return (
    <aside className={`fixed top-14 bottom-0 left-0 z-30 bg-surface border-r border-line overflow-y-auto transition-[width] duration-200
      ${collapsed ? 'w-[72px]' : 'w-60'}`}>
      <nav className="p-3 space-y-4">
        {NAV.filter((g) => (!g.adminOnly || isAdmin) && (!g.authOnly || isAuthenticated)).map((group, gi) => (
          <div key={gi} className={gi > 0 ? 'pt-4 border-t border-line/60' : ''}>
            {group.title && !collapsed && (
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">{group.title}</p>
            )}
            <ul className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} title={collapsed ? label : undefined}
                    className={({ isActive }) => `flex items-center rounded-lg text-sm transition-colors
                      ${collapsed ? 'flex-col gap-1 py-3 px-1 text-[10px]' : 'gap-4 px-3 h-10'}
                      ${isActive ? 'bg-accent-soft text-fg font-semibold' : 'text-muted hover:bg-surface-2 hover:text-fg'}`}>
                    {({ isActive }) => (
                      <>
                        <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-accent' : ''}`} />
                        <span className="truncate">{label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {!collapsed && (
        <p className="absolute bottom-0 inset-x-0 px-6 py-4 text-[11px] leading-relaxed text-subtle">
          © 2026 VideoHub · Graduation project
        </p>
      )}
    </aside>
  );
}
