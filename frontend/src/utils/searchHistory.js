/**
 * Lịch sử tìm kiếm lưu ở trình duyệt (WebCache trong sơ đồ tuần tự tìm kiếm: getMatchedHistory, saveHistory).
 * Mỗi người dùng một danh sách riêng (khách: "guest"), mới nhất trước, tối đa 10 từ khóa.
 * Từ khóa đã xóa khỏi lịch sử được nhớ riêng để không hiện lại ở phần gợi ý chung của chính người đó.
 */
const MAX_ITEMS = 10;
const MAX_HIDDEN = 100;
const keyOf = (userId) => `vh_search_history:${userId ?? 'guest'}`;
const hiddenKeyOf = (userId) => `vh_search_hidden:${userId ?? 'guest'}`;
/** Dạng so sánh của từ khóa (gợi ý từ Redis đã là NFC, chữ thường). */
export const normalizeKeyword = (text) => text.normalize('NFC').toLowerCase();
const same = (a, b) => normalizeKeyword(a) === normalizeKeyword(b);

function read(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const getHistory = (userId) => read(keyOf(userId));

/** Từ khóa người này đã xóa khỏi lịch sử (dạng so sánh). */
export const getHidden = (userId) => new Set(read(hiddenKeyOf(userId)).map(normalizeKeyword));

function write(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch { /* bộ nhớ trình duyệt đầy hoặc bị chặn: bỏ qua, tìm kiếm vẫn chạy */ }
  return list;
}

export function saveHistory(userId, keyword) {
  // Tìm lại thì bỏ ẩn.
  write(hiddenKeyOf(userId), read(hiddenKeyOf(userId)).filter((x) => !same(x, keyword)));
  return write(keyOf(userId), [keyword, ...getHistory(userId).filter((x) => !same(x, keyword))].slice(0, MAX_ITEMS));
}

export function removeHistory(userId, keyword) {
  write(hiddenKeyOf(userId), [keyword, ...read(hiddenKeyOf(userId)).filter((x) => !same(x, keyword))].slice(0, MAX_HIDDEN));
  return write(keyOf(userId), getHistory(userId).filter((x) => !same(x, keyword)));
}

/** Các từ khóa đã tìm có chứa chữ đang gõ (chưa gõ gì → tất cả). */
export function matchHistory(list, text) {
  const t = text.trim().toLowerCase();
  return list.filter((x) => x.toLowerCase().includes(t));
}
