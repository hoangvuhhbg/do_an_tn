import { test, expect } from '@playwright/test';

test('tiêu đề tab theo trang và trang 404', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Trang chủ · VideoHub/);
  await page.goto('/khong-ton-tai');
  await expect(page.getByText('Không tìm thấy trang')).toBeVisible();
  await expect(page).toHaveTitle(/Không tìm thấy trang · VideoHub/);
});

test('viền focus chỉ hiện khi dùng bàn phím', async ({ page }) => {
  await page.goto('/');
  const chip = page.getByRole('button', { name: 'Tất cả', exact: true });
  await chip.click();
  const o1 = await chip.evaluate((e) => getComputedStyle(e).outlineStyle);
  expect(o1).toBe('none');
  await page.keyboard.press('Tab');
  const o2 = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  expect(o2).not.toBe('none');
});

for (const width of [1280, 1366, 1920]) {
  test(`không tràn ngang ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('[data-testid="video-row"]').first()).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(0);
  });
}

test('hàng video có nút cuộn phải và mờ mép khi còn nội dung', async ({ page }) => {
  await page.goto('/');
  const row = page.locator('[data-testid="video-row"]').first();
  await expect(row.getByRole('button', { name: 'Cuộn phải' })).toBeVisible();
  await row.getByRole('button', { name: 'Cuộn phải' }).click();
  await expect(row.getByRole('button', { name: 'Cuộn trái' })).toBeVisible();
});
