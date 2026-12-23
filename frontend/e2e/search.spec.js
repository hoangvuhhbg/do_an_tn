import { test, expect } from '@playwright/test';
import { MOVIES, loginUI, newTestUser, cleanupE2E, keepSearchKeywords } from './helpers.js';

const box = (page) => page.getByLabel('Search query');
const dropdown = (page) => page.getByRole('list', { name: 'Search history and suggestions' });
// Dòng lịch sử cá nhân là dòng có nút xóa; dòng gợi ý chung từ Redis không có.
const history = (page) => dropdown(page).getByRole('listitem')
  .filter({ has: page.getByRole('button', { name: /from search history/ }) });
const titles = (page) => page.locator('main h3');
async function search(page, q) {
  await box(page).fill(q);
  await box(page).press('Enter');
  await expect(page.getByRole('heading', { name: `Results for “${q}”` })).toBeVisible();
}

test.describe('tìm kiếm video', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/'); });
  let restoreKeywords;
  test.beforeAll(() => { restoreKeywords = keepSearchKeywords(); });
  test.afterAll(() => { restoreKeywords?.(); cleanupE2E(); });

  test('khớp tiêu đề đứng đầu, bấm vào mở trang xem', async ({ page }) => {
    await search(page, 'star wars');
    await expect(titles(page).first()).toHaveText(MOVIES.starWars.title);
    await expect(page.locator('main')).toContainText('Return of the Jedi');   // không chứa từ khóa, tìm được nhờ nghĩa
    await expect(page.getByText('Showing title matches only')).toHaveCount(0);
    await titles(page).first().click();
    await expect(page).toHaveURL(new RegExp(`/watch\\?v=${MOVIES.starWars.id}`));
    await page.goBack();
    await expect(box(page)).toHaveValue('star wars');
  });

  test('tìm theo nghĩa khi không tiêu đề nào chứa từ khóa', async ({ page }) => {
    await search(page, 'dinosaurs on an island');
    await expect(titles(page).first()).toHaveText('Jurassic Park');
  });

  test('không có kết quả', async ({ page }) => {
    await search(page, 'asdfghjkl');
    await expect(page.getByText('No results found for “asdfghjkl”')).toBeVisible();
  });

  test('lịch sử: hiện khi bấm vào ô, lọc theo chữ đang gõ, tìm lại, xóa, riêng từng người dùng', async ({ page }) => {
    await search(page, 'shark');
    await search(page, 'batman');
    await page.goto('/');
    await box(page).click();
    await expect(history(page)).toHaveText(['batman', 'shark']);
    await box(page).fill('sha');
    await expect(history(page)).toHaveText(['shark']);
    await dropdown(page).getByRole('button', { name: 'shark', exact: true }).click();
    await expect(page).toHaveURL(/\/search\?q=shark$/);
    await page.goto('/');
    await box(page).click();
    await page.getByRole('button', { name: 'Remove “shark” from search history' }).click();
    await expect(history(page)).toHaveText(['batman']);

    const { username } = await newTestUser();
    await loginUI(page, username);
    await box(page).fill('bat');   // gõ đầu chữ, không phụ thuộc số từ khóa đang có trong Redis
    await expect(dropdown(page).getByRole('button', { name: 'batman', exact: true })).toBeVisible();   // gợi ý chung
    await expect(history(page)).toHaveCount(0);
  });

  test('xóa khỏi lịch sử thì từ khóa không hiện lại ở phần gợi ý, tìm lại thì hiện', async ({ page }) => {
    // Gợi ý giả để kết quả không phụ thuộc Redis.
    await page.route('**/api/v1/videos/suggestions?*', (route) => route.fulfill({ json: ['shark', 'jaws'] }));
    const option = (name) => dropdown(page).getByRole('button', { name, exact: true });
    await search(page, 'Shark');
    await page.goto('/');
    await box(page).click();
    await expect(option('jaws')).toBeVisible();
    await page.getByRole('button', { name: 'Remove “Shark” from search history' }).click();
    await expect(option('Shark')).toHaveCount(0);
    await expect(option('shark')).toHaveCount(0);

    await page.reload();
    await box(page).click();
    await expect(option('jaws')).toBeVisible();
    await expect(option('shark')).toHaveCount(0);

    await search(page, 'shark');
    await page.goto('/');
    await box(page).click();
    await expect(history(page)).toHaveText(['shark']);
  });

  test('FastAPI lỗi (source = title): ghi chú nhỏ, không phải thông báo lỗi', async ({ page }) => {
    await page.route('**/api/v1/videos/search?*', (route) => route.fulfill({
      json: { source: 'title', videos: [{ id: MOVIES.alien.id, title: 'Alien', viewCount: 1, durationSeconds: 120 }] },
    }));
    await search(page, 'alien');
    await expect(page.getByText('Showing title matches only')).toBeVisible();
    await expect(titles(page)).toHaveText(['Alien']);
    await expect(page.getByText('Search failed')).toHaveCount(0);
  });
});
