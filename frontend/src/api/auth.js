import client from './client';

/** user-service: đăng nhập trả về chuỗi JWT. */
export async function signin(username, password) {
  const res = await client.post('/api/v1/auth/signin', { username, password }, { responseType: 'text' });
  return typeof res.data === 'string' ? res.data.trim() : res.data;
}

export async function signup(username, password, displayName) {
  const res = await client.post('/api/v1/auth/signup', { username, password, displayName: displayName || null },
    { responseType: 'text' });
  return res.data;
}
