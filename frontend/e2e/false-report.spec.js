import { test, expect } from '@playwright/test';
import { api, newTestUser, loginUI, ADMIN, tokenOf, cleanupE2E, sql } from './helpers.js';

// Chống báo cáo sai (quyết định C9): quy tắc gửi, đánh dấu lạm dụng, cảnh báo, xếp hạng, thống kê.
const A = '/api/v1/admin/violations';
let admin;
let owner;
let ownerId;
let seq = 0;

/** Video riêng của test, dùng chung file HLS với video mẫu. */
function newVideo() {
  const id = `e2e_fr${String(++seq).padStart(5, '0')}`;
  sql(`INSERT INTO video (id, object_key, title, status, uploader_id, duration_seconds, created_at)
       SELECT '${id}', object_key, 'E2E false report ${seq}', 'COMPLETED', ${ownerId}, 60, now() FROM video WHERE status = 'COMPLETED' LIMIT 1`);
  return id;
}
const report = (u, video, reason = 'SPAM', description = null) =>
  api.post(`/api/v1/videos/${video}/violations`, { reason, description }, u.token);
const reject = async (id, abusive) =>
  expect((await api.post(`${A}/${id}/reject`, { adminNote: null, abusive }, admin)).status).toBe(200);
const idOf = (u) => sql(`SELECT id FROM users WHERE username = '${u.username}'`);

test.beforeAll(async () => {
  admin = await tokenOf(ADMIN.username, ADMIN.password);
  owner = await newTestUser();
  ownerId = idOf(owner);
});
test.afterAll(() => cleanupE2E());

test('bị bác bỏ thì chỉ không báo cáo lại được cùng lý do; "Khác" bắt buộc mô tả', async () => {
  const u = await newTestUser();
  const v = newVideo();
  const first = await report(u, v);
  expect(first.status).toBe(201);
  expect(first.data.alerts).toBeNull(); // người dùng không thấy cảnh báo của admin
  await reject(first.data.id, false);
  expect((await report(u, v)).status).toBe(409);
  expect((await report(u, v, 'OTHER')).status).toBe(400);
  expect((await report(u, v, 'COPYRIGHT')).status).toBe(201);
});

test('tối đa 3 báo cáo đang chờ, kể cả khi gửi cùng lúc', async () => {
  const u = await newTestUser();
  const videos = Array.from({ length: 12 }, newVideo);
  const s = (await Promise.all(videos.map((v) => report(u, v)))).map((r) => r.status);
  expect(s.filter((x) => x === 201)).toHaveLength(3);
  expect(s.filter((x) => x === 429)).toHaveLength(9);
});

test('admin đánh dấu lạm dụng lần thứ 2 → khóa quyền báo cáo, có tag hạng và nằm trong bảng xếp hạng', async ({ page, browser }) => {
  const u = await newTestUser();
  // 20 lần sai cũ để chắc chắn đứng hạng 1, trong đó 1 lần lạm dụng, trải trên 3 video
  const old = [newVideo(), newVideo(), newVideo()];
  sql(`INSERT INTO violation (reason, status, abusive, created_at, resolved_at, user_id, video_id)
       SELECT 'VIOLENCE', 'REJECTED', g = 1, now() - interval '2 days', now() - interval '1 day', ${idOf(u)}, (ARRAY['${old.join("','")}'])[g % 3 + 1] FROM generate_series(1, 20) g`);
  for (let i = 0; i < 3; i++) expect((await report(u, newVideo())).status).toBe(201);

  await loginUI(page, ADMIN.username, ADMIN.password);
  await page.goto('/admin/reports');
  const row = page.locator('tr', { hasText: u.username }).first();
  await expect(row.getByText('#1 False reporter')).toBeVisible();
  await expect(row.getByText('Flagged for abuse (1/2)')).toBeVisible();
  await expect(row.getByText('20 of 20 rejected')).toBeVisible();
  await expect(row.getByText('This user reported 6 videos from this channel in 7 days')).toBeVisible();

  await row.getByRole('button', { name: 'No violation' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox').check();
  await expect(dialog).toContainText('This is the 2nd abuse mark');
  await expect(dialog).toContainText('unable to report for 7 days');
  await dialog.getByRole('button', { name: 'No violation' }).click();
  await expect(page.getByText('Report rejected and marked as abuse.')).toBeVisible();
  await expect(page.locator('tr', { hasText: u.username }).first().getByText('Suspended until')).toBeVisible();

  // Trang xếp hạng, bấm tên thì lọc báo cáo của người đó
  await page.goto('/admin/reporters');
  const first = page.locator('tbody tr').first();
  await expect(first).toContainText(u.username);
  await expect(first).toContainText('100%');
  await first.getByRole('link', { name: u.username }).click();
  await expect(page.getByText(`Showing reports from ${u.username}`)).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(23);

  // Người bị khóa thấy lý do, vẫn thích được video
  const v = newVideo();
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await loginUI(p, u.username);
  await p.goto(`/watch?v=${v}`);
  await p.getByRole('button', { name: 'Report', exact: true }).click();
  await p.getByText('Other', { exact: true }).click();
  await expect(p.getByRole('button', { name: 'Submit report' })).toBeDisabled();
  await p.getByRole('dialog').getByRole('textbox').fill('test');
  await p.getByRole('button', { name: 'Submit report' }).click();
  await expect(p.getByText(/You cannot report videos until .* because of repeated false reports/)).toBeVisible();
  await ctx.close();
  expect((await report(u, v)).status).toBe(403);
  expect((await api.post(`/api/v1/videos/${v}/like`, undefined, u.token)).status).toBe(200);
});

test('trang thống kê khớp số liệu trong DB; người dùng thường không xem được', async ({ page }) => {
  const u = await newTestUser();
  await report(u, newVideo());
  for (const p of ['stats', 'reporters']) expect((await api.get(`${A}/${p}`, u.token)).status).toBe(403);

  const { data } = await api.get(`${A}/stats`, admin);
  expect(data.pending).toBe(Number(sql("SELECT count(*) FROM violation WHERE status = 'PENDING'")));
  expect(data.daily).toHaveLength(30);
  const sum = (l) => l.reduce((s, r) => s + r.upheld + r.rejected + r.pending, 0);
  expect(sum(data.reasons)).toBe(data.daily.reduce((s, d) => s + d.count, 0));

  await loginUI(page, ADMIN.username, ADMIN.password);
  await page.goto('/admin/dashboard');
  await expect(page.getByRole('link', { name: /Pending now/ })).toContainText(String(data.pending));
  for (const h of ['Reports per day', 'Reports by reason', 'Top false reporters', 'Most reported channels'])
    await expect(page.getByRole('heading', { name: h })).toBeVisible();
});
