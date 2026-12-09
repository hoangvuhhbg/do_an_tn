import { test, expect } from '@playwright/test';
import { newTestUser, loginUI, MOVIES, cleanupE2E, sql, localTs } from './helpers.js';

// Star Wars thuộc kênh "VideoHub Originals" (kenh1) — quyet-dinh.md D10.
const CHANNEL = 'VideoHub Originals';
const SECTION = 'Từ các kênh bạn đăng ký';

test.afterAll(() => cleanupE2E());

test('đăng ký kênh → mục trang chủ → hủy ở trang Kênh đã đăng ký', async ({ page }) => {
  const u = await newTestUser();
  await loginUI(page, u.username);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Phổ biến gần đây' })).toBeVisible();
  await expect(page.getByRole('heading', { name: SECTION })).toHaveCount(0);

  await page.goto(`/watch?v=${MOVIES.starWars.id}`);
  const btn = page.getByTestId('subscribe-button');
  await expect(btn).toHaveText('Đăng ký');
  const before = await page.getByTestId('subscriber-count').innerText();
  await btn.click();
  await expect(btn).toHaveText('Đã đăng ký');
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('subscriber-count')).not.toHaveText(before);

  await page.goto('/');
  const section = page.locator('section').filter({ has: page.getByRole('heading', { name: SECTION }) });
  await expect(section).toBeVisible();
  await expect(section.getByText(CHANNEL).first()).toBeVisible();

  await page.getByRole('link', { name: 'Kênh đã đăng ký' }).click();
  await expect(page).toHaveTitle(/Kênh đã đăng ký · VideoHub/);
  const list = page.getByTestId('subscription-list');
  await expect(list.getByText(CHANNEL)).toBeVisible();
  await list.getByRole('button', { name: 'Hủy đăng ký' }).click();
  await expect(page.getByText('Bạn chưa đăng ký kênh nào')).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Phổ biến gần đây' })).toBeVisible();
  await expect(page.getByRole('heading', { name: SECTION })).toHaveCount(0);
});

test('chuông thông báo: số chưa đọc, mở thông báo → trang xem video, hết số', async ({ page }) => {
  const u = await newTestUser();
  const uid = sql(`SELECT id FROM users WHERE username = '${u.username}'`);
  // Giả lập listener đã tạo thông báo NEW_VIDEO (luồng thật cần upload + transcode, đã test bằng curl)
  sql(`INSERT INTO notifications (recipient_id, type, video_id, created_at)
       VALUES (${uid}, 'NEW_VIDEO', '${MOVIES.starWars.id}', '${localTs()}')`);
  await loginUI(page, u.username);

  await expect(page.getByTestId('notification-badge')).toHaveText('1');
  await page.getByTestId('notification-bell').click();
  const item = page.getByTestId('notification-item').first();
  await expect(item).toContainText(`${CHANNEL} đã đăng video mới: Star Wars`);
  await expect(item).toContainText('vừa xong');
  await item.click();
  await expect(page).toHaveURL(new RegExp(`/watch\\?v=${MOVIES.starWars.id}`));
  await expect(page.getByTestId('notification-badge')).toHaveCount(0);

  await page.getByTestId('notification-bell').click();
  await expect(page.getByTestId('notification-panel')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' })).toHaveCount(0);
});

test('khách: không có chuông, bấm Đăng ký → mời đăng nhập', async ({ page }) => {
  await page.goto(`/watch?v=${MOVIES.starWars.id}`);
  await expect(page.getByTestId('subscribe-button')).toHaveText('Đăng ký');
  await expect(page.getByTestId('notification-bell')).toHaveCount(0);
  await page.getByTestId('subscribe-button').click();
  await expect(page.getByText('Đăng nhập để đăng ký kênh.')).toBeVisible();
});
