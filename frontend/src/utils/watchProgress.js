import { useEffect, useState } from 'react';
import { getHistory } from '../api/me';

let cachedUserId = null;
let progressMap = new Map();
let inflight = null;
let pendingSavePromise = null;
const listeners = new Set();

function notify() {
  listeners.forEach((fn) => fn());
}

/** Giữ lại promise của lần gửi tiến độ cuối để getHistory đợi lưu xong trên server. */
export function trackProgressSave(promise) {
  if (!promise) return promise;
  const tracked = Promise.resolve(promise)
    .catch(() => {})
    .finally(() => {
      if (pendingSavePromise === tracked) {
        pendingSavePromise = null;
      }
    });
  pendingSavePromise = tracked;
  return promise;
}

/** Đợi lần gửi tiến độ cuối (nếu đang chạy) hoàn tất. */
export function waitForPendingProgressSave() {
  return pendingSavePromise || Promise.resolve();
}

function ensureLoaded(userId) {
  if (!userId) {
    if (cachedUserId !== null) {
      cachedUserId = null;
      progressMap = new Map();
      inflight = null;
      notify();
    }
    return;
  }
  if (cachedUserId === userId && (inflight || progressMap.size > 0)) return;
  if (cachedUserId !== userId) {
    cachedUserId = userId;
    progressMap = new Map();
    inflight = null;
  }
  if (!inflight) {
    inflight = waitForPendingProgressSave()
      .then(() => getHistory(0, 100))
      .then((res) => {
        if (cachedUserId !== userId) return;
        const next = new Map();
        for (const it of res?.items || []) {
          const vid = it.video?.id;
          if (!vid) continue;
          const dur = it.video?.durationSeconds;
          const pos = it.positionSeconds || 0;
          const ratio = dur > 0
            ? Math.min(1, pos / dur)
            : (it.completed ? 1 : 0);
          if (ratio > 0) next.set(vid, ratio);
        }
        progressMap = next;
        notify();
      })
      .catch(() => {})
      .finally(() => {
        inflight = null;
      });
  }
}

/** Cập nhật cục bộ tiến độ xem của một video để thanh tiến độ trên thẻ phản ánh ngay. */
export function updateLocalVideoProgress(userId, videoId, ratio) {
  if (!userId || !videoId || cachedUserId !== userId) return;
  if (ratio > 0) {
    progressMap.set(videoId, Math.min(1, ratio));
  } else {
    progressMap.delete(videoId);
  }
  notify();
}

/** Hook lấy tỉ lệ đã xem (0..1) cho từng VideoCard mà chỉ gọi API lịch sử 1 lần mỗi phiên. */
export function useVideoProgress(videoId, userId) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((n) => n + 1);
    listeners.add(onChange);
    ensureLoaded(userId);
    return () => listeners.delete(onChange);
  }, [userId]);

  if (!userId || !videoId || cachedUserId !== userId) return 0;
  return progressMap.get(videoId) || 0;
}
