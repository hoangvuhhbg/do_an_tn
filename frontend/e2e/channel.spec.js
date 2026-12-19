import { test, expect } from '@playwright/test';
import { api, newTestUser, loginUI, MOVIES, ADMIN, cleanupE2E, sql } from './helpers.js';

// Trang kênh (quyet-dinh.md mục I). Star Wars thuộc kênh "VideoHub Originals" (kenh1).
const CHANNEL = 'VideoHub Originals';
const channelId = () => sql(`SELECT uploader_id FROM video WHERE id = '${MOVIES.starWars.id}'`);
const cards = (page) => page.getByTestId('channel-videos').locator('h3');

test.afterAll(() => cleanupE2E());

test('API: đi hết các trang được đúng video COMPLETED của kênh, mới nhất trước', async () => {
  const id = channelId();
  const ids = [];
  for (let p = 0, more = true; more; p++) {
    const r = await api.get(`/api/v1/videos/by-channel/${id}?page=${p}&size=60`);
    expect(r.status).toBe(200);
    expect(r.data.items.every((v) => v.channelId === Number(id) && v.channelName === CHANNEL)).toBe(true);
    ids.push(...r.data.items.map((v) => v.id));
    more = r.data.hasMore;
  }
  const expected = sql(`SELECT id FROM video WHERE uploader_id = ${id} AND status = 'COMPLETED'
    ORDER BY created_at DESC, id`).split('\n');
  expect(ids).toEqual(expected);
});

test('trang xem video → trang kênh → Load more → đăng ký / hủy → mở video', async ({ page }) => {
  const id = channelId();
  const u = await newTestUser();
  await loginUI(page, u.username);
  await page.goto(`/watch?v=${MOVIES.starWars.id}`);
  await page.locator(`a[href="/channel/${id}"]`).filter({ hasText: 'Channel' }).click();

  await expect(page).toHaveURL(new RegExp(`/channel/${id}$`));
  await expect(page.getByRole('heading', { level: 1, name: CHANNEL })).toBeVisible();
  await expect(page).toHaveTitle(`${CHANNEL} · VideoHub`);
  await expect(cards(page)).toHaveCount(24);
  await page.getByRole('button', { name: 'Load more' }).click();
  await expect(cards(page)).toHaveCount(48);

  const btn = page.getByTestId('subscribe-button');
  await expect(btn).toHaveText('Subscribe');
  await btn.click();
  await expect(btn).toHaveText('Subscribed');
  await btn.click();
  await expect(btn).toHaveText('Subscribe');

  // Bấm vào ảnh thu nhỏ (không phải tiêu đề) vẫn mở video
  await page.getByTestId('channel-videos').locator('div.group').first().click({ position: { x: 60, y: 40 } });
  await expect(page).toHaveURL(/\/watch\?v=/);
});

test('bấm tên kênh trên banner và thẻ video → trang kênh; bấm chỗ khác trên thẻ → video', async ({ page }) => {
  const openChannel = async (link) => {
    const href = await link.getAttribute('href');
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByTestId('channel-header')).toBeVisible();
  };

  await page.goto('/');
  await openChannel(page.locator('.hero-carousel > div[aria-hidden="false"] a[href^="/channel/"]'));

  // Thẻ dạng lưới (trang chủ)
  await page.goto('/');
  const card = page.locator('div.group.relative').filter({ has: page.locator('h3') }).first();
  await openChannel(card.locator('p a[href^="/channel/"]'));
  await page.goBack();
  await card.click({ position: { x: 60, y: 40 } });
  await expect(page).toHaveURL(/\/watch\?v=/);

  // Thẻ dạng ngang (video liên quan)
  await openChannel(page.locator('div.group.relative').filter({ has: page.locator('h4') })
    .first().locator('a[href^="/channel/"]'));
});

test('tên kênh ở Kênh đã đăng ký, Lịch sử xem, Video đã thích, playlist đều mở trang kênh', async ({ page }) => {
  const id = channelId();
  const u = await newTestUser();
  const video = MOVIES.starWars.id;
  await api.post(`/api/v1/subscriptions/${id}`, undefined, u.token);
  await api.post(`/api/v1/videos/${video}/progress`, { watchedSeconds: 30 }, u.token);
  await api.post(`/api/v1/videos/${video}/like`, undefined, u.token);
  const playlist = await api.post('/api/v1/playlists', { name: 'Channel links' }, u.token);
  await api.post(`/api/v1/playlists/${playlist.data.id}/videos`, { videoId: video }, u.token);
  await loginUI(page, u.username);

  for (const path of ['/subscriptions', '/history', '/liked', `/playlists/${playlist.data.id}`]) {
    await page.goto(path);
    await page.getByRole('main').getByRole('link', { name: new RegExp(CHANNEL) }).first().click();
    await expect(page, path).toHaveURL(new RegExp(`/channel/${id}$`));
  }
});

test('kênh không tồn tại / ADMIN / chưa có video / kênh của chính mình', async ({ page }) => {
  const adminId = sql(`SELECT id FROM users WHERE username = '${ADMIN.username}'`);
  for (const bad of ['999999999', 'abc', adminId]) {
    await page.goto(`/channel/${bad}`);
    await expect(page.getByText('Channel not found')).toBeVisible();
  }

  const u = await newTestUser();
  const own = sql(`SELECT id FROM users WHERE username = '${u.username}'`);
  await loginUI(page, u.username);
  await page.goto(`/channel/${own}`);
  await expect(page.getByText('This channel has no videos yet')).toBeVisible();
  await expect(page.getByTestId('subscriber-count')).toHaveText('0 subscribers');
  await expect(page.getByTestId('subscribe-button')).toHaveCount(0);
});
