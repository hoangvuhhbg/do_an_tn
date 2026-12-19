import { test, expect } from '@playwright/test';

const slides = (page) => page.locator('.hero-carousel > div[aria-hidden]');
const dots = (page) => page.locator('button[aria-label^="Select movie"]');
const activeIdx = async (page) => {
  const n = await dots(page).count();
  for (let i = 0; i < n; i++) if ((await dots(page).nth(i).getAttribute('class')).includes('w-7')) return i;
  return -1;
};

test.describe('băng chuyền banner', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(dots(page).first()).toBeVisible();
    await page.mouse.move(0, 0);
  });

  test('có 5 chấm, chọn chấm chuyển phim', async ({ page }) => {
    expect(await dots(page).count()).toBe(5);
    await dots(page).nth(3).click();
    await expect.poll(() => activeIdx(page)).toBe(3);
  });

  test('bấm mép phải/trái chuyển phim', async ({ page }) => {
    await dots(page).nth(0).click();
    await page.mouse.move(0, 0);
    await page.getByRole('button', { name: 'Next movie' }).click({ force: true });
    await expect.poll(() => activeIdx(page)).toBe(1);
    await page.getByRole('button', { name: 'Previous movie' }).click({ force: true });
    await expect.poll(() => activeIdx(page)).toBe(0);
  });

  test('tự chuyển sau khoảng 7 giây', async ({ page }) => {
    await dots(page).nth(0).click();
    await page.mouse.move(0, 0);
    await expect.poll(() => activeIdx(page), { timeout: 12_000 }).toBe(1);
  });

  test('phím mũi tên khi banner được focus', async ({ page }) => {
    await page.locator('.hero-carousel').focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => activeIdx(page)).toBeGreaterThan(0);
  });
});
