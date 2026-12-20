import client from './client';

export const getComments = (videoId) =>
    client.get(`/api/v1/comments/video/${videoId}`).then((r) => r.data);

export const addComment = ({ videoId, content, parentId = null }) =>
    client.post('/api/v1/comments/upload', { videoId, content, parentId }).then((r) => r.data);

export const deleteComment = (commentId) =>
    client.delete(`/api/v1/comments/${commentId}`).then((r) => r.data);