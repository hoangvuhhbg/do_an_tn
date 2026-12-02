/**
 * Giải mã phần payload của JWT (không kiểm tra chữ ký — việc đó do backend làm).
 * JWT của user-service: sub = username, userId, role (USER/ADMIN), exp (giây).
 */
export function decodeJwt(token) {
  try {
    const part = token.split('.')[1];
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)); // hỗ trợ ký tự UTF-8 (tiếng Việt)
  } catch {
    return null;
  }
}

/** Trả về { userId, username, displayName, role, exp } (displayName = tên hiển thị, không có thì username) hoặc null nếu token hỏng / hết hạn. */
export function userFromToken(token) {
  if (!token) return null;
  const p = decodeJwt(token);
  if (!p || !p.sub) return null;
  if (p.exp && p.exp * 1000 <= Date.now()) return null;
  return { userId: p.userId, username: p.sub, displayName: p.displayName || p.sub, role: p.role || 'USER', exp: p.exp };
}
