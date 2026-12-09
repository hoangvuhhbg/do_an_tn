import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { api, tokenOf, newTestUser, loginUI, blurAll, MOVIES, ADMIN, sql, cleanupE2E, localTs } from './helpers.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs/screenshots');
const shot = async (page, name) => {
  await blurAll(page);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, name) });
};
/** Băng chuyền: về phim 1, đợi hết crossfade, giữ chuột trên banner để nó không tự chuyển. */
async function settleCarousel(page) {
  await page.locator('button[aria-label^="Chọn phim 1"]').click();
  await page.locator('.hero-carousel').hover({ position: { x: 600, y: 200 } });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  await page.waitForTimeout(300);
}

test.describe.configure({ mode: 'serial' });
test.afterAll(() => {
  sql(`DELETE FROM notifications WHERE recipient_id = (SELECT id FROM users WHERE username = 'demo') AND video_id = '${MOVIES.jedi.id}'`);
  sql(`UPDATE video SET status='COMPLETED' WHERE id='${MOVIES.firstContact.id}'`);
  sql(`DELETE FROM violation WHERE video_id='${MOVIES.firstContact.id}'`);
  cleanupE2E();
});

test('chụp toàn bộ màn hình demo', async ({ page, browser }) => {
  // Đưa tài khoản demo về đúng kịch bản: lịch sử chỉ có Star Wars (các lần chạy trước có thể làm lịch sử lệch)
  const demoToken = await tokenOf('demo');
  const hist = (await api.get('/api/v1/me/history?page=0&size=100', demoToken)).data;
  for (const v of hist.videos || hist.content || hist.items || []) {
    if ((v.id || v.video?.id) !== MOVIES.starWars.id) await api.del(`/api/v1/me/history/${v.id || v.video.id}`, demoToken);
  }
  // 01–02: khách
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill('');
  await shot(page, '01-dang-nhap.png');
  await page.goto('/');
  await expect(page.locator('button[aria-label^="Chọn phim"]').first()).toBeVisible();
  await settleCarousel(page);
  await shot(page, '02-trang-chu-khach.png');

  // 03–07, 09–10: tài khoản demo
  await loginUI(page, 'demo');
  await page.goto('/');
  await expect(page.getByText(/Phù hợp \d+%/).first()).toBeVisible();
  await settleCarousel(page);
  await shot(page, '03-trang-chu-goi-y.png');

  await page.goto(`/watch?v=${MOVIES.starWars.id}`);
  await expect(page.getByRole('button', { name: /^Đã thích/ })).toBeVisible();
  await page.waitForTimeout(2500);
  await shot(page, '04-xem-video.png');

  await page.route('**/api/v1/videos/*/progress', (r) => r.abort()); // chỉ để chụp, không ghi lịch sử
  await page.goto(`/watch?v=${MOVIES.jedi.id}`);
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Phim yêu thích')).toBeVisible();
  await shot(page, '05-luu-playlist.png');   // không bấm lưu → playlist demo giữ 4 phim

  await page.goto('/playlists');
  await expect(page.getByText('Phim yêu thích')).toBeVisible();
  await shot(page, '06-quan-ly-playlist.png');
  await page.getByRole('button', { name: 'Xem chi tiết' }).first().click();
  await expect(page.getByText('Blade Runner').first()).toBeVisible();
  await shot(page, '07-chi-tiet-playlist.png');

  await page.goto('/history');
  await expect(page.getByText('Star Wars').first()).toBeVisible();
  await shot(page, '09-lich-su-xem.png');
  await page.goto('/liked');
  await expect(page.getByText('Star Wars').first()).toBeVisible();
  await shot(page, '10-video-da-thich.png');

  // 14–16: đăng ký kênh + thông báo (quyết định F). demo đã đăng ký kenh1, kenh2 trong seed-demo.js.
  await page.goto('/');
  const subSection = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Từ các kênh bạn đăng ký' }) });
  await expect(subSection).toBeVisible();
  await subSection.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -90));
  await shot(page, '14-kenh-dang-ky-trang-chu.png');
  await page.goto('/subscriptions');
  await expect(page.getByTestId('subscription-list')).toBeVisible();
  await shot(page, '15-kenh-da-dang-ky.png');
  // Thông báo chèn trực tiếp để chụp (luồng thật: upload → transcode → NotificationListener), xóa ở afterAll
  sql(`INSERT INTO notifications (recipient_id, type, video_id, created_at)
       SELECT id, 'NEW_VIDEO', '${MOVIES.jedi.id}', '${localTs(12 * 60000)}' FROM users WHERE username = 'demo'
       ON CONFLICT DO NOTHING`);
  await page.goto('/');
  await expect(page.getByTestId('notification-badge')).toBeVisible();
  await page.getByTestId('notification-bell').click();
  await expect(page.getByTestId('notification-item').first()).toBeVisible();
  await page.waitForTimeout(400);
  await shot(page, '16-thong-bao.png');
  await page.keyboard.press('Escape');

  // 08: báo cáo vi phạm — dùng user mẫu user7 cho dữ liệu trông thật; báo cáo bị xóa ở afterAll
  sql(`DELETE FROM violation WHERE video_id='${MOVIES.firstContact.id}'`);
  const p2 = await (await browser.newContext()).newPage();
  await loginUI(p2, 'user7');
  await p2.goto(`/watch?v=${MOVIES.firstContact.id}`);
  await p2.getByRole('button', { name: 'Báo cáo', exact: true }).click();
  await p2.getByText('Nội dung bạo lực', { exact: true }).click();
  await p2.getByRole('dialog').locator('textarea').fill('Cảnh bạo lực quá mức, không phù hợp để hiển thị công khai.');
  await p2.waitForTimeout(400);
  await shot(p2, '08-bao-cao-vi-pham.png');
  await p2.getByRole('button', { name: 'Gửi báo cáo' }).click();
  await expect(p2.getByRole('dialog')).toHaveCount(0);

  // 11–13: admin
  const ap = await (await browser.newContext()).newPage();
  await loginUI(ap, ADMIN.username, ADMIN.password);
  await ap.goto('/admin');
  await expect(ap.getByText('Star Trek: First Contact').first()).toBeVisible();
  await shot(ap, '11-admin-tong-quan.png');
  await ap.goto('/admin/reports');
  await expect(ap.locator('tr', { hasText: 'Star Trek: First Contact' }).first()).toBeVisible();
  await shot(ap, '12-quan-ly-bao-cao.png');
  await ap.locator('tr', { hasText: 'Star Trek: First Contact' }).first().getByRole('button', { name: 'Xem video' }).click();
  await expect(ap.getByRole('dialog')).toBeVisible();
  await ap.waitForTimeout(2500);
  await shot(ap, '13-admin-xem-video.png');
});
