import { test, expect } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { api, cleanupE2E, env, loginUI, MOVIES, newTestUser, sql } from './helpers.js';

// Chủ video xóa video ở trang My videos: xóa mềm (DELETED), video biến mất khỏi xem/tìm kiếm, file HLS bị xóa.
// Cần worker + ffmpeg đang chạy (video phải transcode xong mới thử xóa video đã xuất bản).
const MINIO = env.MINIO_PUBLIC_ENDPOINT || 'http://127.0.0.1:9000';
let mp4;

test.beforeAll(() => {
  // file 3 giây có tiếng (worker lỗi với video không có tiếng)
  mp4 = path.join(os.tmpdir(), 'e2e-delete-video.mp4');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=duration=3:size=320x240:rate=25',
    '-f', 'lavfi', '-i', 'sine=duration=3', '-shortest', '-c:v', 'libx264', '-c:a', 'aac', mp4]);
});
test.afterAll(() => cleanupE2E());

test('xóa video đã xuất bản → DELETED, không xem/tìm được, file HLS bị xóa', async ({ page }) => {
  test.setTimeout(150_000);
  const u = await newTestUser();
  const title = `E2E delete ${Date.now().toString(36)}`;
  await loginUI(page, u.username);

  // tải lên và xuất bản qua giao diện
  await page.goto('/my-videos');
  await page.getByRole('button', { name: 'Upload video' }).first().click();
  await page.locator('input[type="file"]').setInputFiles(mp4);
  await page.getByRole('button', { name: 'Upload & Continue' }).click();
  await page.waitForURL(/\/my-videos\/[^/]+\/edit$/);
  const id = page.url().split('/').at(-2);
  await page.getByPlaceholder('Enter a catchy title for your video').fill(title);
  await page.getByRole('button', { name: 'Publish video' }).click();
  await page.waitForURL(/\/my-videos$/);

  // đợi worker transcode xong
  await expect.poll(() => sql(`SELECT status FROM video WHERE id = '${id}'`), { timeout: 120_000, intervals: [2_000] })
    .toBe('COMPLETED');
  expect((await fetch(`${MINIO}/hls-videos/${id}/master.m3u8`)).status).toBe(200);

  await page.reload();
  const row = page.locator('tr', { hasText: title });
  await expect(row).toContainText('Published');
  await row.getByRole('button', { name: 'Delete video' }).click();
  await expect(page.getByRole('dialog')).toContainText('will be deleted');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('Video deleted.')).toBeVisible();
  await expect(row).toHaveCount(0);

  // server: xóa mềm, không xem được, không tìm thấy, file HLS đã xóa
  expect(sql(`SELECT status FROM video WHERE id = '${id}'`)).toBe('DELETED');
  expect((await api.get(`/api/v1/videos/watch?v=${id}`)).status).toBe(404);
  const search = await api.get(`/api/v1/videos/search?q=${encodeURIComponent(title)}`);
  expect(search.data.videos.map((v) => v.id)).not.toContain(id);
  expect((await fetch(`${MINIO}/hls-videos/${id}/master.m3u8`)).status).toBe(404);

  // xóa lần nữa → 404
  expect((await api.del(`/api/v1/videos/${id}`, u.token)).status).toBe(404);
});

test('API: không phải chủ → 403, chưa đăng nhập → 401, video giữ nguyên', async () => {
  const u = await newTestUser();
  expect((await api.del(`/api/v1/videos/${MOVIES.starWars.id}`, u.token)).status).toBe(403);
  expect((await api.del(`/api/v1/videos/${MOVIES.starWars.id}`)).status).toBe(401);
  expect(sql(`SELECT status FROM video WHERE id = '${MOVIES.starWars.id}'`)).toBe('COMPLETED');
});
