const KEY_PREFIX = 'vh_my_videos_';

function storageKey(userId) {
  return `${KEY_PREFIX}${userId || 'guest'}`;
}

/** Lấy danh sách videoId đã upload được lưu cục bộ theo user. */
export function getMyVideoIds(userId) {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id.trim()) : [];
  } catch {
    return [];
  }
}

/** Thêm một videoId lên đầu danh sách (bỏ trùng). */
export function addMyVideoId(userId, videoId) {
  if (!videoId) return [];
  const next = [videoId, ...getMyVideoIds(userId).filter((id) => id !== videoId)];
  localStorage.setItem(storageKey(userId), JSON.stringify(next));
  return next;
}

/** Gỡ videoId khỏi danh sách theo dõi cục bộ. */
export function removeMyVideoId(userId, videoId) {
  const next = getMyVideoIds(userId).filter((id) => id !== videoId);
  localStorage.setItem(storageKey(userId), JSON.stringify(next));
  return next;
}
