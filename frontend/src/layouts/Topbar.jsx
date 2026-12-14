import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Avatar from '../components/Avatar.jsx';
import Button from '../components/Button.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import {
  IconDashboard, IconLogin, IconLogout, IconMenu, IconPlaylist, IconSearch, IconUpload, IconVideo, Logo,
} from '../components/icons.jsx';

/**
 * Thanh trên: logo, ô tìm kiếm, nút tải video lên, đăng nhập / avatar + menu.
 * Tìm kiếm và tải lên thuộc module của bạn cùng nhóm → tạm báo "Sắp ra mắt".
 */
export default function Topbar({ onToggleSidebar }) {
  const { user, isAdmin, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const close = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  function onSearch(e) {
    e.preventDefault();
    toast.info('Tính năng tìm kiếm video sắp ra mắt.');
  }

  function onLogout() {
    setMenuOpen(false);
    logout();
    toast.success('Đã đăng xuất.');
    navigate('/login');
  }

  const go = (path) => { setMenuOpen(false); navigate(path); };

  return (
    <header className="fixed top-0 inset-x-0 z-40 h-14 flex items-center gap-4 px-4 bg-surface shadow-card border-b border-line">
      <div className="flex items-center gap-2 w-[220px] shrink-0">
        <button onClick={onToggleSidebar} className="p-2 rounded-full text-muted hover:text-fg hover:bg-surface-2" aria-label="Thu gọn thanh bên">
          <IconMenu />
        </button>
        <Link to="/" aria-label="Trang chủ VideoHub"><Logo /></Link>
      </div>

      <form onSubmit={onSearch} className="flex-1 flex justify-center">
        <div className="flex w-full max-w-[600px]">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm kiếm video"
            className="flex-1 h-10 px-4 bg-surface border border-line rounded-l-full text-sm placeholder:text-subtle focus:outline-none focus:border-accent/70" />
          <button type="submit" className="h-10 px-5 bg-surface-2 border border-l-0 border-line rounded-r-full text-muted hover:text-fg" aria-label="Tìm kiếm">
            <IconSearch />
          </button>
        </div>
      </form>

      <div className="flex items-center gap-2 shrink-0">
        <Button variant="secondary" icon={IconUpload} onClick={() => navigate('/my-videos?upload=1')}>
          Tải video lên
        </Button>
        {user && <NotificationBell />}
        {user ? (
          <div className="relative" ref={menuRef}>
            <button onClick={() => setMenuOpen((v) => !v)} className="ml-1 rounded-full focus-visible:shadow-glow" aria-label="Menu tài khoản">
              <Avatar name={user.displayName} size={36} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 card shadow-pop py-2 animate-slide-up">
                <div className="flex items-center gap-3 px-4 py-3 border-b border-line">
                  <Avatar name={user.displayName} size={40} />
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{user.displayName}</p>
                    <p className="text-xs text-muted">{isAdmin ? 'Quản trị viên' : 'Người dùng'}</p>
                  </div>
                </div>
                <MenuItem icon={IconVideo} onClick={() => go('/my-videos')}>Video của tôi</MenuItem>
                <MenuItem icon={IconPlaylist} onClick={() => go('/playlists')}>Danh sách phát của tôi</MenuItem>
                {isAdmin && <MenuItem icon={IconDashboard} onClick={() => go('/admin')}>Trang quản trị</MenuItem>}
                <div className="my-1 border-t border-line" />
                <MenuItem icon={IconLogout} onClick={onLogout}>Đăng xuất</MenuItem>
              </div>
            )}
          </div>
        ) : (
          <Button to="/login" variant="primary" icon={IconLogin}>Đăng nhập</Button>
        )}
      </div>
    </header>
  );
}

function MenuItem({ icon: Icon, onClick, children }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-fg/90 hover:bg-surface-2">
      <Icon className="w-[18px] h-[18px] text-muted" />
      {children}
    </button>
  );
}

