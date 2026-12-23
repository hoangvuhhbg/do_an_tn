// Tạo báo cáo vi phạm mẫu cho trang thống kê và bảng xếp hạng người báo cáo sai (quyết định C9):
//   node e2e/seed-reports.js           xóa dữ liệu mẫu cũ rồi tạo lại (chạy lại được)
//   node e2e/seed-reports.js --clean   chỉ xóa
// Tài khoản reportdemo1…6 (mật khẩu DEMO_PASSWORD), video bị khóa có id "rpdemo…". Không đụng dữ liệu khác.
// Script 06 xóa các báo cáo gắn với video mẫu, sau khi chạy nó thì chạy lại file này.
import { signup, sql, localTs, sampleVideoId, ADMIN } from './helpers.js';

const USERS = "(SELECT id FROM users WHERE username ~ '^reportdemo[0-9]$')";
const VIDEOS = "(SELECT id FROM video WHERE id LIKE 'rpdemo%')";
sql(`DELETE FROM violation WHERE user_id IN ${USERS} OR video_id IN ${VIDEOS}`);
sql("DELETE FROM video WHERE id LIKE 'rpdemo%'");
if (process.argv.includes('--clean')) {
  sql(`DELETE FROM users WHERE id IN ${USERS}`);
  console.log('Đã xóa dữ liệu báo cáo mẫu.');
  process.exit(0);
}

const NAMES = ['Honest Helen', 'Busy Ben', 'Mistaken Max', 'Rival Rick', 'Spammy Sam', 'New Nina'];
for (let i = 0; i < NAMES.length; i++) await signup(`reportdemo${i + 1}`, NAMES[i]);
const uid = NAMES.map((_, i) => sql(`SELECT id FROM users WHERE username = 'reportdemo${i + 1}'`));
const admin = sql(`SELECT id FROM users WHERE username = '${ADMIN.username}'`);

// Video đang hiện của từng kênh mẫu, trừ phim dùng trong kịch bản demo và test
const keep = [11, 1891, 1892, 348, 78, 199].map((t) => `'${sampleVideoId(t)}'`).join(',');
const pool = {};
for (let k = 1; k <= 5; k++) {
  pool[k] = sql(`SELECT v.id FROM video v JOIN users u ON u.id = v.uploader_id WHERE u.username = 'kenh${k}'
    AND v.status = 'COMPLETED' AND v.id NOT IN (${keep}) ORDER BY v.id LIMIT 40`).split('\n').filter(Boolean);
}
if (Object.values(pool).some((p) => p.length < 40)) throw new Error('Thiếu video mẫu, chạy script 06 trước.');

const DAY = 86_400_000;
const REASONS = ['COPYRIGHT', 'SPAM', 'VIOLENCE', 'NOT_FOR_CHILDREN', 'COPYRIGHT', 'SPAM', 'OTHER'];
let n = 0;
let blocked = 0;

/** Thêm một báo cáo. result: up (đúng, video bị khóa), no (bác bỏ), abuse (lạm dụng), wait (đang chờ). */
function add(user, channel, result, daysAgo) {
  const reason = REASONS[n % REASONS.length];
  const created = daysAgo * DAY + (n % 5) * 3_600_000 + 600_000;
  const resolved = created - Math.min(created - 60_000, (2 + (n * 7) % 30) * 3_600_000);
  let video = pool[channel].shift();
  if (result === 'up') {
    // Báo cáo đúng thì video phải bị khóa: tạo video riêng, không khóa video mẫu
    const id = `rpdemo${String(++blocked).padStart(5, '0')}`;
    sql(`INSERT INTO video (id, object_key, title, status, uploader_id, genre, duration_seconds, thumbnail_url, created_at)
         SELECT '${id}', object_key, 'Reupload: ' || replace(title, '''', ''), 'BLOCKED', uploader_id, genre, duration_seconds, thumbnail_url,
                '${localTs(created + 2 * DAY)}' FROM video WHERE id = '${video}'`);
    video = id;
  }
  const status = { up: 'RESOLVED', wait: 'PENDING' }[result] || 'REJECTED';
  const done = status !== 'PENDING';
  sql(`INSERT INTO violation (reason, description, status, abusive, created_at, resolved_at, admin_id, user_id, video_id)
       VALUES ('${reason}', ${reason === 'OTHER' ? "'Misleading title and thumbnail'" : 'NULL'}, '${status}', ${result === 'abuse'},
               '${localTs(created)}', ${done ? `'${localTs(resolved)}'` : 'NULL'}, ${done ? admin : 'NULL'}, ${uid[user - 1]}, '${video}')`);
  n++;
}

// 1: báo đúng nhiều
[27, 25, 22, 19, 16, 13, 11, 8, 4].forEach((d, i) => add(1, (i % 5) + 1, i === 4 ? 'no' : 'up', d));
add(1, 2, 'wait', 1);
// 2: báo nhiều, sai 30%
[28, 26, 21, 20, 17, 14, 12, 9, 6, 5].forEach((d, i) => add(2, ((i + 2) % 5) + 1, i % 3 === 1 ? 'no' : 'up', d));
add(2, 3, 'wait', 0);
// 3: báo nhầm thật, không bị đánh dấu lạm dụng
[24, 18, 15, 10, 7].forEach((d, i) => add(3, (i % 5) + 1, i === 2 ? 'up' : 'no', d));
// 4: nhắm vào kênh 5, đủ 2 lần lạm dụng nên đang bị khóa quyền báo cáo
[9, 9, 9, 8, 8, 8, 8, 5, 5].forEach((d, i) => add(4, 5, i >= 7 ? 'abuse' : 'no', d));
[4, 4].forEach((d) => add(4, 5, 'wait', d));
// 5: 1 lần lạm dụng, thêm 1 lần nữa là bị khóa; đang nhắm vào kênh 4
[23, 12, 11, 6, 6, 5].forEach((d, i) => add(5, 4, i === 5 ? 'abuse' : i === 0 ? 'up' : 'no', d));
[3, 2, 1].forEach((d) => add(5, 4, 'wait', d));
// 6: người mới
add(6, 1, 'wait', 1);

console.log(`Đã tạo ${n} báo cáo mẫu, ${blocked} video bị khóa, tài khoản reportdemo1…${NAMES.length}.`);
