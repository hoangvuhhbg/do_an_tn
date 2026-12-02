import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Topbar from './Topbar.jsx';
import Sidebar from './Sidebar.jsx';

/** Bố cục chính: thanh trên cố định + thanh bên (thu gọn được) + nội dung trang. */
export default function MainLayout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('vh_sidebar') === '1');
  const toggle = () => setCollapsed((c) => {
    localStorage.setItem('vh_sidebar', c ? '0' : '1');
    return !c;
  });
  return (
    <div className="min-h-screen">
      <Topbar onToggleSidebar={toggle} />
      <Sidebar collapsed={collapsed} />
      <main className={`pt-14 transition-[padding] duration-200 ${collapsed ? 'pl-[72px]' : 'pl-60'}`}>
        <Outlet />
      </main>
    </div>
  );
}
