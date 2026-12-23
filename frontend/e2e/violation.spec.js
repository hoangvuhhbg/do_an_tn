import { test, expect } from '@playwright/test';
import { api, newTestUser, loginUI, MOVIES, ADMIN, tokenOf, cleanupE2E, sql, redisDel } from './helpers.js';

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

test('My videos: hiện thời lượng; còn báo cáo chờ xử lý thì chủ không xóa được, admin bác bỏ rồi mới xóa được', async ({ page }) => {
  const [owner, reporter] = [await newTestUser(), await newTestUser()];
  const uid = sql(`SELECT id FROM users WHERE username = '${owner.username}'`);
  const id = 'e2e_report0';
  // dùng chung file HLS của video mẫu nên lúc xóa không đụng tới file thật
  sql(`INSERT INTO video (id, object_key, title, status, uploader_id, duration_seconds, created_at)
       SELECT '${id}', object_key, 'E2E reported', 'COMPLETED', ${uid}, 125, now() FROM video WHERE id = '${V.id}'`);
  expect((await api.post(`/api/v1/videos/${id}/violations`, { reason: 'SPAM', description: null }, reporter.token)).status).toBeLessThan(300);

  await loginUI(page, owner.username);
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify([v])), [`vh_my_videos_${uid}`, id]);
  await page.goto('/my-videos');
  const row = page.locator('tr', { hasText: 'E2E reported' });
  await expect(row.getByText('2:05').first()).toBeVisible();
  const remove = async () => {
    await row.getByRole('button', { name: 'Delete video' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
  };
  await remove();
  await expect(page.getByText('This video has a pending report')).toBeVisible();
  expect(sql(`SELECT status FROM video WHERE id = '${id}'`)).toBe('COMPLETED');

  const report = sql(`SELECT id FROM violation WHERE video_id = '${id}'`);
  const admin = await tokenOf(ADMIN.username, ADMIN.password);
  expect((await api.post(`/api/v1/admin/violations/${report}/reject`, { adminNote: null }, admin)).status).toBe(200);
  await page.reload();
  await remove();
  await expect(page.getByText('Video deleted.')).toBeVisible();
  expect(sql(`SELECT status FROM video WHERE id = '${id}'`)).toBe('DELETED');
});
