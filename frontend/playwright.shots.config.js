import base from './playwright.config.js';

// Chụp ảnh báo cáo: npm run shots, ảnh lưu ở docs/screenshots/*.png (khung 1440×900)
export default { ...base, testIgnore: undefined, testMatch: /shots\.spec\.js/, timeout: 120_000 };
