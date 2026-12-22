import { test, expect } from '@playwright/test';
import { api, cleanupE2E, loginUI, MOVIES, newTestUser, sql } from './helpers.js';

// Lượt xem, cộng dồn tiến độ, bình luận và các mã lỗi của trang xem.
const video = MOVIES.firstContact;
const views = async () => (await api.get(`/api/v1/videos/watch?v=${video.id}`)).data.viewCount;

test.afterAll(() => cleanupE2E());

test('lượt xem: cùng một người trong 30 phút chỉ tính một lần', async () => {
  const u = await newTestUser();
  const before = await views();
  expect((await api.post(`/api/v1/videos/${video.id}/view`, undefined, u.token)).status).toBe(204);
  expect((await api.post(`/api/v1/videos/${video.id}/view`, undefined, u.token)).status).toBe(204);
  expect(await views()).toBe(before + 1);
});

test('tiến độ: xem tiếp trong 30 phút được cộng dồn, không vượt thời lượng', async () => {
  const u = await newTestUser();
  const send = async (s) => (await api.post(`/api/v1/videos/${video.id}/progress`,
    { watchedSeconds: s, positionSeconds: 60 }, u.token)).data;
  expect(await send(60)).toMatchObject({ watchDurationSeconds: 60, completed: false });
  expect(await send(50)).toMatchObject({ watchDurationSeconds: 110, completed: true });
  const last = await send(50);
  expect(last.watchDurationSeconds).toBe(last.durationSeconds);
});

test('trang xem: tải lại rồi xem tiếp được cộng dồn, thông báo xem tiếp bằng tiếng Anh', async ({ page }) => {
  const u = await newTestUser();
  const total = () => Number(sql(`SELECT coalesce(sum(watch_duration_seconds), 0) FROM watch_history w
    JOIN users u ON u.id = w.user_id WHERE u.username = '${u.username}'`));
  const watchFor = async (seconds) => {
    await page.goto(`/watch?v=${video.id}`);
    const v = page.locator('video');
    await v.evaluate((el) => { el.muted = true; return el.play(); });
    const from = await v.evaluate((el) => el.currentTime);
    await expect.poll(() => v.evaluate((el) => el.currentTime), { timeout: 30_000 }).toBeGreaterThan(from + seconds);
    await v.evaluate((el) => el.pause());
  };
  await loginUI(page, u.username);
  await watchFor(7);
  await expect.poll(total).toBeGreaterThanOrEqual(5);
  const first = total();
  await watchFor(4);
  await expect(page.getByText('Resume from where you left off at')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start over' })).toBeVisible();
  await expect.poll(total).toBeGreaterThanOrEqual(first + 2);
});

test('bình luận: chỉ người viết thấy nút xóa và xóa được', async ({ page }) => {
  const [a, b] = [await newTestUser(), await newTestUser()];
  const text = `E2E comment ${a.username}`;
  await api.post('/api/v1/comments/upload', { content: text, videoId: video.id, parentId: null }, a.token);
  const row = page.locator('div.flex.gap-3.items-start', { hasText: text });

  await loginUI(page, b.username);
  await page.goto(`/watch?v=${video.id}`);
  await expect(row).toBeVisible();
  await expect(row.getByText(`E2E ${a.username}`, { exact: true })).toBeVisible();   // tên hiển thị, không phải username
  await expect(row.getByRole('button', { name: 'Delete' })).toHaveCount(0);

  await page.evaluate(() => localStorage.clear());
  await loginUI(page, a.username);
  await page.goto(`/watch?v=${video.id}`);
  page.on('dialog', (d) => d.accept());
  await row.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Comment deleted.')).toBeVisible();
  await expect(row).toHaveCount(0);
});

test('mã lỗi: video không tồn tại 404, thêm video chưa sẵn sàng vào playlist 400, sync-views không còn', async () => {
  const u = await newTestUser();
  expect((await api.get('/api/v1/videos/watch?v=khong_co_00')).status).toBe(404);
  sql(`INSERT INTO video (id, object_key, title, status, uploader_id)
       SELECT 'e2e_draft_0', 'e2e_draft_0.mp4', 'E2E draft', 'DRAFT', id FROM users WHERE username = '${u.username}'`);
  const p = await api.post('/api/v1/playlists', { name: 'E2E' }, u.token);
  expect((await api.post(`/api/v1/playlists/${p.data.id}/videos`, { videoId: 'e2e_draft_0' }, u.token)).status).toBe(400);
  expect((await api.post(`/api/v1/playlists/${p.data.id}/videos`, { videoId: video.id }, u.token)).status).toBeLessThan(300);
  expect((await api.post('/api/v1/videos/sync-views', undefined, u.token)).status).toBeGreaterThanOrEqual(400);
});
