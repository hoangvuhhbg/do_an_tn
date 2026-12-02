import { test, expect } from '@playwright/test';
import { newTestUser, loginUI, MOVIES, cleanupE2E } from './helpers.js';

test.afterAll(() => cleanupE2E());

test('tạo playlist, lưu video, xem chi tiết, xóa', async ({ page }) => {
  const u = await newTestUser();
  await loginUI(page, u.username);
  await page.goto('/playlists');
  await expect(page.getByText('Bạn chưa có danh sách phát nào')).toBeVisible();

  // Lưu từ trang xem video, tạo playlist mới ngay trong hộp thoại
  await page.goto(`/watch?v=${MOVIES.alien.id}`);
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo danh sách phát mới' }).click();
  await page.getByLabel('Tên danh sách phát').fill('E2E yêu thích');
  await page.getByRole('button', { name: 'Tạo', exact: true }).click();
  await expect(page.getByText(/Đã tạo "E2E yêu thích"/)).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/playlists');
  await expect(page.getByText('E2E yêu thích')).toBeVisible();
  await page.getByRole('button', { name: 'Xem chi tiết' }).click();
  await expect(page).toHaveTitle(/E2E yêu thích · VideoHub/);
  await expect(page.getByText('Alien').first()).toBeVisible();

  await page.goto('/playlists');
  await page.getByRole('button', { name: 'Xóa danh sách phát' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa', exact: true }).click();
  await expect(page.getByText('Bạn chưa có danh sách phát nào')).toBeVisible();
});
