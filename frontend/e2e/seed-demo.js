// Tạo tài khoản demo cố định cho ảnh chụp báo cáo (chạy lại được, không trùng):
//   node e2e/seed-demo.js
// demo / "Người dùng Demo" / DEMO_PASSWORD. Xem hết Star Wars + Thích; playlist "Phim yêu thích" 4 phim;
// đăng ký kênh "VideoHub Originals" (kenh1) và "Góc Điện Ảnh" (kenh2) (quyết định F). Chạy lại sau script 06
// (script 06 tạo lại kênh mẫu với id mới nên lượt đăng ký cũ mất).
// Script 06 chỉ xóa user^[0-9]+$ và kenh[1-5] nên không đụng tài khoản này.
import { api, signup, tokenOf, MOVIES, sql } from './helpers.js';

const r = await signup('demo', 'Người dùng Demo');
console.log('signup demo →', r.status === 200 || r.status === 201 ? 'tạo mới' : `đã có (${r.status})`);
const token = await tokenOf('demo');

await api.post(`/api/v1/videos/${MOVIES.starWars.id}/progress`, { watchedSeconds: 120 }, token);
const like = await api.get(`/api/v1/videos/${MOVIES.starWars.id}/like`, token);
if (!like.data.liked) await api.post(`/api/v1/videos/${MOVIES.starWars.id}/like`, null, token);

const lists = (await api.get('/api/v1/playlists', token)).data;
let pl = lists.find((p) => p.name === 'Phim yêu thích');
if (!pl) pl = (await api.post('/api/v1/playlists', { name: 'Phim yêu thích' }, token)).data;
for (const m of [MOVIES.starWars, MOVIES.empire, MOVIES.alien, MOVIES.bladeRunner]) {
  const x = await api.post(`/api/v1/playlists/${pl.id}/videos`, { videoId: m.id }, token);
  console.log('thêm', m.title, '→', x.status);
}
for (const username of ['kenh1', 'kenh2']) {
  const channelId = sql(`SELECT id FROM users WHERE username = '${username}'`);
  const x = await api.post(`/api/v1/subscriptions/${channelId}`, null, token);
  console.log('đăng ký kênh', x.data?.name ?? username, '→', x.status);
}
const rec = (await api.get('/api/v1/recommendations?limit=12', token)).data;
console.log('gợi ý:', rec.source, (rec.videos || []).slice(0, 6).map((v) => `${v.title} [${v.reasonTitle} | ${v.matchScore}]`));
