import { test, expect } from '@playwright/test';
import { api, newTestUser, loginUI, MOVIES, cleanupE2E } from './helpers.js';

test.afterAll(() => cleanupE2E());

test('lịch sử xem và video đã thích', async ({ page }) => {
  const u = await newTestUser();
  await api.post(`/api/v1/videos/${MOVIES.alien.id}/progress`, { watchedSeconds: 60 }, u.token);
  await api.post(`/api/v1/videos/${MOVIES.empire.id}/like`, null, u.token);
  await loginUI(page, u.username);

  await page.goto('/history');
  await expect(page).toHaveTitle(/Watch history · VideoHub/);
  await expect(page.getByText('Alien').first()).toBeVisible();
  await page.getByRole('button', { name: /Remove from history/ }).first().click();
  const confirm = page.getByRole('dialog').getByRole('button', { name: /Remove/ });
  if (await confirm.count()) await confirm.last().click();
  await expect(page.getByText("You haven't watched any videos yet")).toBeVisible();

  await page.goto('/liked');
  await expect(page).toHaveTitle(/Liked videos · VideoHub/);
  await expect(page.getByText('The Empire Strikes Back').first()).toBeVisible();
  await api.post(`/api/v1/videos/${MOVIES.empire.id}/like`, null, u.token); // bỏ thích
  await page.reload();
  await expect(page.getByText("You haven't liked any videos yet")).toBeVisible();
});
