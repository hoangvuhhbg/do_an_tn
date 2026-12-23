import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || 'http://localhost:5173';

/** Đọc .env ở gốc repo (không in ra bất kỳ giá trị nào). */
export const env = Object.fromEntries(
  fs.readFileSync(path.join(dir, '../../.env'), 'utf8').split('\n')
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
);
export const DEMO_PASSWORD = env.DEMO_PASSWORD;
export const ADMIN = { username: env.ADMIN_USERNAME || 'admin', password: env.ADMIN_PASSWORD };

/** id video mẫu, tính giống script 06. */
export const sampleVideoId = (tmdbId) =>
  crypto.createHash('sha256').update(`movielens:${tmdbId}`).digest().subarray(0, 8).toString('base64url');
export const MOVIES = {
  starWars: { id: sampleVideoId(11), title: 'Star Wars' },
  empire: { id: sampleVideoId(1891), title: 'The Empire Strikes Back' },
  jedi: { id: sampleVideoId(1892), title: 'Return of the Jedi' },
  alien: { id: sampleVideoId(348), title: 'Alien' },
  bladeRunner: { id: sampleVideoId(78), title: 'Blade Runner' },
  firstContact: { id: sampleVideoId(199), title: 'Star Trek: First Contact' },
};

async function call(method, url, { token, body } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* chuỗi thường */ }
  return { status: res.status, data };
}
export const api = {
  get: (u, token) => call('GET', u, { token }),
  post: (u, body, token) => call('POST', u, { token, body }),
  del: (u, token) => call('DELETE', u, { token }),
};

export async function signup(username, displayName) {
  return api.post('/api/v1/auth/signup', { username, password: DEMO_PASSWORD, displayName });
}
export async function tokenOf(username, password = DEMO_PASSWORD) {
  const r = await api.post('/api/v1/auth/signin', { username, password });
  if (r.status !== 200) throw new Error(`signin ${username} → ${r.status}`);
  return typeof r.data === 'string' ? r.data.replace(/^"|"$/g, '') : r.data.token;
}
export async function newTestUser(prefix = 'e2e') {
  const username = `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const r = await signup(username, `E2E ${username}`);
  if (![200, 201].includes(r.status)) throw new Error(`signup ${username} → ${r.status}`);
  return { username, token: await tokenOf(username) };
}

/** Đăng nhập qua form. */
export async function loginUI(page, username, password = DEMO_PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

/**
 * Chạy SQL (psql qua cổng 5433) – dùng để dọn dữ liệu test.
 * Máy không có lệnh psql (thường gặp trên Windows) thì chạy psql bên trong container streaming-postgres.
 */
let psqlInDocker = false;
export function sql(query) {
  const user = env.POSTGRES_USER || 'do_an';
  const db = env.POSTGRES_DB || 'do_an';
  if (!psqlInDocker) {
    try {
      return execFileSync('psql', ['-h', '127.0.0.1', '-p', env.POSTGRES_PORT || '5433', '-U', user,
        '-d', db, '-At', '-c', query],
      { env: { ...process.env, PGPASSWORD: env.POSTGRES_PASSWORD }, encoding: 'utf8' }).trim();
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      psqlInDocker = true;
    }
  }
  return execFileSync('docker', ['exec', 'streaming-postgres', 'psql', '-U', user, '-d', db,
    '-v', 'ON_ERROR_STOP=1', '-At', '-c', query], { encoding: 'utf8' }).trim();
}
/** Giờ địa phương 'YYYY-MM-DD HH:MM:SS' (backend ghi LocalDateTime theo giờ máy; localtimestamp của Postgres là UTC). */
export function localTs(msAgo = 0) {
  const d = new Date(Date.now() - msAgo - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 19).replace('T', ' ');
}
export const redisDel = (pattern) => {
  try {
    execFileSync('docker', ['exec', 'streaming-redis', 'sh', '-c',
      `redis-cli --scan --pattern '${pattern}' | xargs -r redis-cli del`]);
  } catch { /* redis không chạy thì bỏ qua */ }
};

const redisCli = (...args) => execFileSync('docker', ['exec', 'streaming-redis', 'redis-cli', ...args]).toString().trim();

/** Giữ lại từ khóa gợi ý (Redis) trước khi test tìm kiếm; gọi hàm trả về để khôi phục. */
export function keepSearchKeywords() {
  const had = redisCli('exists', 'search:keywords') === '1';
  if (had) redisCli('copy', 'search:keywords', 'e2e:search:keywords', 'replace');
  return () => (had ? redisCli('rename', 'e2e:search:keywords', 'search:keywords') : redisCli('del', 'search:keywords'));
}

/** Xóa toàn bộ dữ liệu của user test e2e_* (không đụng demo, user mẫu). */
export function cleanupE2E() {
  const ids = "(SELECT id FROM users WHERE username LIKE 'e2e\\_%')";
  const keys = sql("SELECT id FROM users WHERE username LIKE 'e2e\\_%'").split('\n').filter(Boolean);
  // video do user test đăng (kể cả đã xóa mềm) và mọi thứ trỏ tới chúng
  const vids = `(SELECT id FROM video WHERE uploader_id IN ${ids})`;
  for (const t of ['likes', 'watch_history', 'violation', 'comment', 'playlist_item', 'notifications'])
    sql(`DELETE FROM ${t} WHERE video_id IN ${vids}`);
  sql(`DELETE FROM video WHERE uploader_id IN ${ids}`);
  for (const t of ['likes', 'watch_history', 'violation', 'comment'])
    sql(`DELETE FROM ${t} WHERE user_id IN ${ids}`);
  sql(`DELETE FROM playlist_item WHERE playlist_id IN (SELECT id FROM playlist WHERE user_id IN ${ids})`);
  sql(`DELETE FROM playlist WHERE user_id IN ${ids}`);
  sql(`DELETE FROM subscriptions WHERE subscriber_id IN ${ids} OR channel_id IN ${ids}`);
  sql(`DELETE FROM notifications WHERE recipient_id IN ${ids}`);
  sql("DELETE FROM users WHERE username LIKE 'e2e\\_%'");
  keys.forEach((id) => redisDel(`rec:user:${id}`));
}

/** Tắt animation và con trỏ nhấp nháy để ảnh chụp ổn định. */
export async function blurAll(page) {
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(0, 0);
}
