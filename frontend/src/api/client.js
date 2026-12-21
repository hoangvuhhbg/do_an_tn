import axios from 'axios';

/** axios dùng chung. Để baseURL rỗng vì /api đi qua proxy của Vite tới gateway 8080. */
export const TOKEN_KEY = 'vh_token';

const client = axios.create({ timeout: 15000 });

// Gắn JWT vào mọi request nếu đã đăng nhập.
client.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// AuthContext đăng ký hàm xử lý 401 ở đây, tránh import vòng.
let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

client.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    // 401 khi đăng nhập là sai mật khẩu chứ không phải hết phiên
    if (status === 401 && !url.startsWith('/api/v1/auth') && localStorage.getItem(TOKEN_KEY)) {
      onUnauthorized?.();
    }
    return Promise.reject(error);
  },
);

/** Câu lỗi để hiện cho người dùng: ưu tiên message của backend, không có thì theo mã HTTP. */
export function errorMessage(error, byStatus = {}, fallback = 'Something went wrong, please try again.') {
  if (!error?.response) return 'Cannot reach the server. Check that the backend is running.';
  const { status, data } = error.response;
  if (byStatus[status]) return byStatus[status];
  const msg = typeof data === 'string' ? data : data?.message;
  const technical = /^(No message available|Forbidden|Unauthorized|Not Found)$|JSON parse|Exception|Required request/i;
  if (msg && msg.length < 300 && !technical.test(msg)) return msg;
  const defaults = {
    400: 'Invalid data.',
    401: 'You need to sign in to do this.',
    403: 'You do not have permission to do this.',
    404: 'Not found.',
    409: 'Duplicate or already processed.',
  };
  return defaults[status] || fallback;
}

export default client;
