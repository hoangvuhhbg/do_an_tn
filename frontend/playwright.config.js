import { defineConfig } from '@playwright/test';

// Cần các dịch vụ đang chạy: frontend 5173, gateway 8080, user-service 8081, videoservice 8082, FastAPI 8000, Postgres, Redis.
export default defineConfig({
  testDir: './e2e',
  // shots.spec.js (chụp ảnh báo cáo, ghi đè docs/screenshots) KHÔNG chạy trong npm run e2e; chạy riêng bằng npm run shots
  testMatch: /.*\.spec\.js/,
  testIgnore: /shots\.spec\.js/,
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
    viewport: { width: 1440, height: 900 },
    locale: 'vi-VN',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
