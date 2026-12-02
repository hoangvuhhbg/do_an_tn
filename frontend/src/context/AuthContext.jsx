import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TOKEN_KEY, setUnauthorizedHandler } from '../api/client';
import { signin } from '../api/auth';
import { userFromToken } from '../utils/jwt';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);

function initialToken() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && !userFromToken(token)) {
    localStorage.removeItem(TOKEN_KEY); // token hỏng hoặc hết hạn
    return null;
  }
  return token;
}

/**
 * Trạng thái đăng nhập: JWT lưu ở localStorage, user = { userId, username, role } giải mã từ JWT.
 * Thay cho "lấy user từ session" trong thiết kế.
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(initialToken);
  const user = useMemo(() => userFromToken(token), [token]);
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const login = useCallback(async (username, password) => {
    const jwt = await signin(username, password);
    const u = userFromToken(jwt);
    if (!u) throw new Error('Token không hợp lệ');
    localStorage.setItem(TOKEN_KEY, jwt);
    setToken(jwt);
    return u;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }, []);

  // Gặp 401 (token hết hạn / sai) → đăng xuất và về trang đăng nhập, giữ trang đang mở để quay lại.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      toast.warning('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
      const here = location.pathname + location.search;
      navigate(`/login?redirect=${encodeURIComponent(here)}`, { replace: true });
    });
  }, [logout, navigate, location, toast]);

  // Tự đăng xuất khi token hết hạn trong lúc đang mở trang.
  useEffect(() => {
    if (!user?.exp) return undefined;
    const ms = user.exp * 1000 - Date.now();
    const t = setTimeout(() => {
      logout();
      toast.warning('Phiên đăng nhập đã hết hạn.');
    }, Math.min(Math.max(ms, 0), 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [user, logout, toast]);

  const value = useMemo(
    () => ({ token, user, isAuthenticated: !!user, isAdmin: user?.role === 'ADMIN', login, logout }),
    [token, user, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

/** Trang chủ theo vai trò. */
export function homeFor(user) {
  return user?.role === 'ADMIN' ? '/admin' : '/';
}
