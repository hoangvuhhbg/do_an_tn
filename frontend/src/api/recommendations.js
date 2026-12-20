import client from './client';

/** Trang chủ: { source: "personal" | "popular", videos: VideoCard[] }. */
export async function getRecommendations(limit = 24) {
  return (await client.get('/api/v1/recommendations', { params: { limit } })).data;
}

/** Video liên quan: { source: "related" | "popular", videos }. */
export async function getRelated(videoId, limit = 12) {
  return (await client.get(`/api/v1/videos/${videoId}/related`, { params: { limit } })).data;
}

/** Video phổ biến 30 ngày, lọc theo thể loại (tên gốc MovieLens, vd. "Sci-Fi") nếu có. Trả VideoCard[]. */
export async function getPopular(genre, limit = 24) {
  const params = { limit };
  if (genre) params.genre = genre;
  return (await client.get('/api/v1/videos/popular', { params })).data;
}
