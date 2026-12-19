import { test, expect } from '@playwright/test';
import { api, newTestUser, loginUI, MOVIES, cleanupE2E } from './helpers.js';

test.afterAll(() => cleanupE2E());

test('user mới thấy phổ biến → xem + thích → gợi ý cá nhân có "Phù hợp xx%" và "Vì bạn đã xem"', async ({ page }) => {
  const u = await newTestUser();
  await loginUI(page, u.username);

  // User mới: chưa có lịch sử → API trả video phổ biến, giao diện không có "Phù hợp"
  const before = await api.get('/api/v1/recommendations?limit=12', u.token);
  expect(before.data.source).toBe('popular');
  await expect(page.getByText(/\d+% match/).first()).toHaveCount(0);

  // Xem Star Wars (ghi tiến độ thật qua API như trình phát) và bấm Thích trên giao diện
  await page.goto(`/watch?v=${MOVIES.starWars.id}`);
  await expect(page).toHaveTitle(/Star Wars · VideoHub/);
  await api.post(`/api/v1/videos/${MOVIES.starWars.id}/progress`, { watchedSeconds: 120 }, u.token);
  await page.getByRole('button', { name: /^Like/ }).click();
  await expect(page.getByRole('button', { name: /Liked/ })).toBeVisible();

  // Quay lại trang chủ: gợi ý cá nhân
  await page.goto('/');
  await expect(page.getByText(/\d+% match/).first()).toBeVisible();
  await expect(page.getByText(/Because you watched/).first()).toBeVisible();
  const after = await api.get('/api/v1/recommendations?limit=12', u.token);
  expect(after.data.source).toBe('personal');
  expect(after.data.videos.every((v) => v.id !== MOVIES.starWars.id)).toBe(true);
});
