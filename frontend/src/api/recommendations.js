import client from './client';

/** Trang chủ: { source: "personal" | "popular", videos: VideoCard[] }. */
export async function getRecommendations(limit = 24) {
  return (await client.get('/api/v1/recommendations', { params: { limit } })).data;
}

/** Video liên quan: { source: "related" | "popular", videos }. */
export async function getRelated(videoId, limit = 12) {
  return (await client.get(`/api/v1/videos/${videoId}/related`, { params: { limit } })).data;
}
