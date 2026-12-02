import client from './client';

/** Module xem video (của Vũ): { video, url } — url là playlist HLS trên MinIO. */
export async function getVideo(videoId) {
  const res = await client.get('/api/v1/videos/watch', { params: { v: videoId } });
  return res.data;
}

/** Module gợi ý: thích / bỏ thích (toggle) → { liked, likeCount }. */
export async function getLike(videoId) {
  return (await client.get(`/api/v1/videos/${videoId}/like`)).data;
}
export async function toggleLike(videoId) {
  return (await client.post(`/api/v1/videos/${videoId}/like`)).data;
}

/** Ghi tiến độ xem (WatchHistory), watchedSeconds = số giây thật từ trình phát. */
export async function sendProgress(videoId, watchedSeconds) {
  return (await client.post(`/api/v1/videos/${videoId}/progress`, { watchedSeconds })).data;
}
