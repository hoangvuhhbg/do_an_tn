import { test, expect } from '@playwright/test';
import { api, newTestUser, loginUI, MOVIES, ADMIN, cleanupE2E, sql, redisDel } from './helpers.js';

const V = MOVIES.firstContact;
test.afterAll(() => {
  sql(`UPDATE video SET status='COMPLETED' WHERE id='${V.id}'`);
  sql(`DELETE FROM violation WHERE video_id='${V.id}'`);
  cleanupE2E();
});

test('báo cáo vi phạm → admin xóa video → video bị khóa', async ({ page, browser }) => {
  sql(`DELETE FROM violation WHERE video_id='${V.id}'`);
  const u = await newTestUser();
  await loginUI(page, u.username);
  await page.goto(`/watch?v=${V.id}`);
  await page.getByRole('button', { name: 'Report', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Report video');
  await page.getByText('Spam', { exact: true }).click();
  await page.getByRole('button', { name: 'Submit report' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Báo cáo trùng thì 409
  const dup = await api.post(`/api/v1/videos/${V.id}/violations`, { reason: 'SPAM', description: null }, u.token);
  expect(dup.status).toBe(409);

  // Admin xử lý
  const ctx = await browser.newContext();
  const ap = await ctx.newPage();
  await ap.goto('/login');
  await ap.getByLabel('Username').fill(ADMIN.username);
  await ap.getByLabel('Password', { exact: true }).fill(ADMIN.password);
  await ap.getByRole('button', { name: 'Sign in', exact: true }).click();
  await ap.waitForURL('/admin');
  await ap.goto('/admin/reports');
  await expect(ap.getByRole('heading', { name: 'Violation reports' })).toBeVisible();
  const row = ap.locator('tr', { hasText: V.title }).first();
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Remove video' }).click();
  await ap.getByRole('dialog').getByRole('button', { name: 'Remove video' }).click();
  await expect.poll(() => sql(`SELECT status FROM video WHERE id='${V.id}'`)).toBe('BLOCKED');
  await ctx.close();

  const w = await api.get(`/api/v1/videos/watch?v=${V.id}`);
  expect(w.status).toBe(404);
  redisDel('rec:user:*');
});
