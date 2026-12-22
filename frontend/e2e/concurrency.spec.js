import { test, expect } from '@playwright/test';
import { api, cleanupE2E, MOVIES, newTestUser, sql } from './helpers.js';

// Nhiều request giống nhau đến cùng lúc: không lỗi 500, không tạo dữ liệu trùng.
const V = MOVIES.firstContact.id;
const N = 8;
const statuses = async (f) => (await Promise.all(Array.from({ length: N }, f))).map((r) => r.status);
const rowsOf = (table, u, cols = 'count(*)') =>
  sql(`SELECT ${cols} FROM ${table} t JOIN users u ON u.id = t.user_id WHERE u.username = '${u.username}'`);

test.afterAll(() => cleanupE2E());

test('thích: 8 lần bấm cùng lúc đều thành công, số chẵn lần nên kết quả là bỏ thích', async () => {
  const u = await newTestUser();
  expect(await statuses(() => api.post(`/api/v1/videos/${V}/like`, undefined, u.token))).toEqual(Array(N).fill(200));
  expect(rowsOf('likes', u)).toBe('0');
});

test('tiến độ: gộp vào một lượt xem, không mất giây nào', async () => {
  const u = await newTestUser();
  expect(await statuses(() => api.post(`/api/v1/videos/${V}/progress`, { watchedSeconds: 5 }, u.token))).toEqual(Array(N).fill(200));
  expect(rowsOf('watch_history', u, 'count(*), sum(watch_duration_seconds)')).toBe('1|40');
});

test('báo cáo: chỉ tạo một, các request còn lại 409', async () => {
  const u = await newTestUser();
  const s = await statuses(() => api.post(`/api/v1/videos/${V}/violations`, { reason: 'SPAM', description: null }, u.token));
  expect(s.filter((x) => x === 409)).toHaveLength(N - 1);
  expect(rowsOf('violation', u)).toBe('1');
});

test('playlist: thêm cùng một video chỉ có một mục', async () => {
  const u = await newTestUser();
  const { id } = (await api.post('/api/v1/playlists', { name: 'E2E' }, u.token)).data;
  const s = await statuses(() => api.post(`/api/v1/playlists/${id}/videos`, { videoId: V }, u.token));
  expect(s.every((x) => x < 300)).toBe(true);
  expect(sql(`SELECT count(*) FROM playlist_item WHERE playlist_id = ${id}`)).toBe('1');
});

test('lịch sử và video đã thích: số trang rất lớn trả danh sách rỗng', async () => {
  const u = await newTestUser();
  for (const p of ['history', 'likes']) {
    const r = await api.get(`/api/v1/me/${p}?page=99999999`, u.token);
    expect(r).toMatchObject({ status: 200, data: { items: [], hasMore: false } });
  }
});
