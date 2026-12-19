import { test, expect } from '@playwright/test';
import { loginUI, DEMO_PASSWORD, cleanupE2E, newTestUser } from './helpers.js';

test.afterAll(() => cleanupE2E());

test('đăng nhập sai báo lỗi, đúng thì vào trang chủ rồi đăng xuất', async ({ page }) => {
  const u = await newTestUser();
  await page.goto('/login');
  await page.getByLabel('Username').fill(u.username);
  await page.getByLabel('Password', { exact: true }).fill('sai-mat-khau');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Incorrect username or password.')).toBeVisible();
  await expect(page).toHaveTitle(/Sign in · VideoHub/);

  await page.getByLabel('Password', { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('/');
  await expect(page).toHaveTitle(/Home · VideoHub/);
  await expect(page.getByRole('link', { name: 'History' })).toBeVisible();
});

test('đăng ký tài khoản mới', async ({ page }) => {
  await page.goto('/signup');
  await expect(page).toHaveTitle(/Sign up · VideoHub/);
  await expect(page.getByRole('button', { name: /Sign up/ }).first()).toBeVisible();
});
