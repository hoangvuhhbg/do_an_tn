import client from './client';

/**
 * Trả { source, videos }.
 * source = "semantic" là tìm đủ, "title" là Recommendation Service lỗi nên chỉ khớp tiêu đề.
 */
export async function searchVideos(q, limit = 48) {
  return (await client.get('/api/v1/videos/search', { params: { q, limit } })).data;
}
export async function getSearchSuggestions(q, limit = 8) {
    const { data } = await client.get('/api/v1/videos/suggestions', {
        params: { q, limit },
    });
    return Array.isArray(data) ? data : [];
}
