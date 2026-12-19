import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import EmptyState from '../EmptyState.jsx';
import Button from '../Button.jsx';
import { IconLock } from '../icons.jsx';

/** Route quản trị: chưa đăng nhập → /login; đăng nhập nhưng không phải ADMIN → trang "Không có quyền". */
export default function AdminRoute() {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  if (!isAdmin) {
    return (
      <EmptyState icon={IconLock} className="min-h-[70vh]" title="Access denied"
        description="This page is for administrators only. If you are an administrator, sign in with your admin account."
        action={<Button to="/">Back to home</Button>} />
    );
  }
  return <Outlet />;
}
