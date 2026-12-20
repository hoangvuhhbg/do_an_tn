import client from './client';

/** Lịch sử xem và video đã thích. Trả { items, hasMore }. */
export const getHistory = async (page = 0, size = 24) =>
  (await client.get('/api/v1/me/history', { params: { page, size } })).data;
export const removeFromHistory = async (videoId) => client.delete(`/api/v1/me/history/${videoId}`);
export const getLikedVideos = async (page = 0, size = 24) =>
  (await client.get('/api/v1/me/likes', { params: { page, size } })).data;
