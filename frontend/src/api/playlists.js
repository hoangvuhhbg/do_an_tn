import client from './client';

export const listPlaylists = async () => (await client.get('/api/v1/playlists')).data;
export const createPlaylist = async (name) => (await client.post('/api/v1/playlists', { name })).data;
export const deletePlaylist = async (id) => client.delete(`/api/v1/playlists/${id}`);
export const getPlaylist = async (id) => (await client.get(`/api/v1/playlists/${id}`)).data;
export const addVideoToPlaylist = async (id, videoId) =>
  (await client.post(`/api/v1/playlists/${id}/videos`, { videoId })).data;
export const removeVideoFromPlaylist = async (id, videoId) =>
  (await client.delete(`/api/v1/playlists/${id}/videos/${videoId}`)).data;
/** Hộp "Lưu vào Playlist": [{ id, name, contains }]. */
export const playlistsForVideo = async (videoId) => (await client.get(`/api/v1/videos/${videoId}/playlists`)).data;
