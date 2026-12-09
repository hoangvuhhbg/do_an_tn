import client from './client';

/**
 * Thông báo (quyết định F5). Mỗi thông báo: { id, type: NEW_VIDEO | VIDEO_READY, videoId, videoTitle,
 * thumbnailUrl, channelName, createdAt, read }.
 */
export const getNotifications = async (page = 0, size = 10) =>
  (await client.get('/api/v1/me/notifications', { params: { page, size } })).data;
export const getUnreadCount = async () => (await client.get('/api/v1/me/notifications/unread-count')).data.count;
export const markNotificationRead = async (id) => client.post(`/api/v1/me/notifications/${id}/read`);
export const markAllNotificationsRead = async () => client.post('/api/v1/me/notifications/read-all');
