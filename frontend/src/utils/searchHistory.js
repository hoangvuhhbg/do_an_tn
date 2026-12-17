/**
 * Lịch sử tìm kiếm lưu ở trình duyệt (WebCache trong sơ đồ tuần tự tìm kiếm: getMatchedHistory, saveHistory).
 * Mỗi người dùng một danh sách riêng (khách: "guest"), mới nhất trước, tối đa 10 từ khóa.
 */
const MAX_ITEMS = 10;
const keyOf = (userId) => `vh_search_history:${userId ?? 'guest'}`;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

export function getHistory(userId) {
  try {
    const list = JSON.parse(localStorage.getItem(keyOf(userId)));
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function write(userId, list) {
  try {
    localStorage.setItem(keyOf(userId), JSON.stringify(list));
  } catch { /* bộ nhớ trình duyệt đầy hoặc bị chặn: bỏ qua, tìm kiếm vẫn chạy */ }
  return list;
}

export function saveHistory(userId, keyword) {
  return write(userId, [keyword, ...getHistory(userId).filter((x) => !same(x, keyword))].slice(0, MAX_ITEMS));
}

export function removeHistory(userId, keyword) {
  return write(userId, getHistory(userId).filter((x) => !same(x, keyword)));
}

/** Các từ khóa đã tìm có chứa chữ đang gõ (chưa gõ gì → tất cả). */
export function matchHistory(list, text) {
  const t = text.trim().toLowerCase();
  return list.filter((x) => x.toLowerCase().includes(t));
}
