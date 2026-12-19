import { test, expect } from '@playwright/test';
import { newTestUser, loginUI, MOVIES, cleanupE2E } from './helpers.js';

test.afterAll(() => cleanupE2E());

test('tạo playlist, lưu video, xem chi tiết, xóa', async ({ page }) => {
  const u = await newTestUser();
  await loginUI(page, u.username);
  await page.goto('/playlists');
  await expect(page.getByText("You don't have any playlists yet")).toBeVisible();

  // Lưu từ trang xem video, tạo playlist mới ngay trong hộp thoại
  await page.goto(`/watch?v=${MOVIES.alien.id}`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Create new playlist' }).click();
  await page.getByLabel('Playlist name').fill('E2E favorites');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByText(/Created "E2E favorites"/)).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/playlists');
  await expect(page.getByText('E2E favorites')).toBeVisible();
  await page.getByRole('button', { name: 'View details' }).click();
  await expect(page).toHaveTitle(/E2E favorites · VideoHub/);
  await expect(page.getByText('Alien').first()).toBeVisible();

  await page.goto('/playlists');
  await page.getByRole('button', { name: 'Delete playlist' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText("You don't have any playlists yet")).toBeVisible();
});
