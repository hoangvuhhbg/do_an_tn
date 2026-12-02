// Tạo tài khoản demo cố định cho ảnh chụp báo cáo (chạy lại được, không trùng):
//   node e2e/seed-demo.js
// demo / "Người dùng Demo" / DEMO_PASSWORD. Xem hết Star Wars + Thích; playlist "Phim yêu thích" 4 phim.
// Script 06 chỉ xóa user^[0-9]+$ và kenh[1-5] nên không đụng tài khoản này.
import { api, signup, tokenOf, MOVIES } from './helpers.js';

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
const rec = (await api.get('/api/v1/recommendations?limit=12', token)).data;
console.log('gợi ý:', rec.source, (rec.videos || []).slice(0, 6).map((v) => `${v.title} [${v.reasonTitle} | ${v.matchScore}]`));
