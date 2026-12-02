import usePageTitle from '../../hooks/usePageTitle.js';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { homeFor, useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { errorMessage } from '../../api/client';
import Button from '../../components/Button.jsx';
import Input from '../../components/Input.jsx';
import { IconAlert, IconEye, IconEyeOff } from '../../components/icons.jsx';

/** Login.jsx (sơ đồ tuần tự module vi phạm): đăng nhập → ADMIN về AdminHome, USER về UserHome. */
export default function Login() {
  usePageTitle('Đăng nhập');
  const { login, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const redirect = params.get('redirect');
  const [username, setUsername] = useState(location.state?.username || '');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to={homeFor(user)} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Vui lòng nhập tên đăng nhập và mật khẩu.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const u = await login(username.trim(), password);
      toast.success(`Xin chào, ${u.username}!`);
      const safeRedirect = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : null;
      navigate(u.role === 'ADMIN' ? (safeRedirect?.startsWith('/admin') ? safeRedirect : '/admin') : (safeRedirect || '/'), { replace: true });
    } catch (err) {
      setError(errorMessage(err, { 401: 'Sai tên đăng nhập hoặc mật khẩu.', 403: 'Sai tên đăng nhập hoặc mật khẩu.' }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-bold tracking-tight">Đăng nhập</h2>
      <p className="text-sm text-muted mt-1.5">Chào mừng bạn quay lại VideoHub.</p>

      {error && (
        <div className="mt-6 flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger-fg">
          <IconAlert className="w-4 h-4 mt-0.5 shrink-0" />{error}
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Input label="Tên đăng nhập" autoFocus autoComplete="username" value={username}
          onChange={(e) => setUsername(e.target.value)} placeholder="Nhập tên đăng nhập" />
        <Input label="Mật khẩu" type={show ? 'text' : 'password'} autoComplete="current-password" value={password}
          onChange={(e) => setPassword(e.target.value)} placeholder="Nhập mật khẩu"
          right={(
            <button type="button" onClick={() => setShow((s) => !s)} className="p-1.5 text-subtle hover:text-fg"
              aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
              {show ? <IconEyeOff className="w-[18px] h-[18px]" /> : <IconEye className="w-[18px] h-[18px]" />}
            </button>
          )} />
        <Button type="submit" size="lg" loading={loading} className="w-full">Đăng nhập</Button>
      </form>

      <p className="mt-6 text-sm text-muted text-center">
        Chưa có tài khoản? <Link to="/signup" className="link font-semibold">Đăng ký ngay</Link>
      </p>
      <p className="mt-2 text-sm text-center"><Link to="/" className="text-subtle hover:text-fg">Tiếp tục mà không đăng nhập →</Link></p>
    </div>
  );
}
