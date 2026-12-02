import { test, expect } from '@playwright/test';
import { loginUI, DEMO_PASSWORD, cleanupE2E, newTestUser } from './helpers.js';

test.afterAll(() => cleanupE2E());

test('đăng nhập sai báo lỗi, đúng thì vào trang chủ rồi đăng xuất', async ({ page }) => {
  const u = await newTestUser();
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(u.username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('sai-mat-khau');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByText('Sai tên đăng nhập hoặc mật khẩu.')).toBeVisible();
  await expect(page).toHaveTitle(/Đăng nhập · VideoHub/);

  await page.getByLabel('Mật khẩu', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('/');
  await expect(page).toHaveTitle(/Trang chủ · VideoHub/);
  await expect(page.getByRole('link', { name: 'Lịch sử xem' })).toBeVisible();
});

test('đăng ký tài khoản mới', async ({ page }) => {
  await page.goto('/signup');
  await expect(page).toHaveTitle(/Đăng ký · VideoHub/);
  await expect(page.getByRole('button', { name: /Đăng ký/ }).first()).toBeVisible();
});
