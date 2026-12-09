import client from './client';

/**
 * Đăng ký kênh (quyết định F2, F4). Gateway chuyển /subscriptions, /channels → user-service;
 * /me/subscription-videos → videoservice.
 * Kênh: { id, name, subscriberCount, subscribed }.
 */
export const getChannel = async (channelId) => (await client.get(`/api/v1/channels/${channelId}`)).data;
export const subscribe = async (channelId) => (await client.post(`/api/v1/subscriptions/${channelId}`)).data;
export const unsubscribe = async (channelId) => (await client.delete(`/api/v1/subscriptions/${channelId}`)).data;
export const getMySubscriptions = async () => (await client.get('/api/v1/subscriptions')).data;

/** Video mới nhất của các kênh đã đăng ký (trang chủ). */
export const getSubscriptionVideos = async (limit = 20) =>
  (await client.get('/api/v1/me/subscription-videos', { params: { limit } })).data;
