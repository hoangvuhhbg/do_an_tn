import client from './client';

/** Trả { video, url }, url là playlist HLS trên MinIO. */
export async function getVideo(videoId) {
  const res = await client.get('/api/v1/videos/watch', { params: { v: videoId } });
  return res.data;
}

/** Chủ video xóa video (server chuyển sang DELETED). 404 không có, 403 không phải chủ, 409 bị khóa. */
export async function deleteVideo(videoId) {
  await client.delete(`/api/v1/videos/${videoId}`);
}

/**
 * Tải file video thô (.mp4) lên MinIO (tạo bản ghi trạng thái DRAFT).
 * Trả về { message, videoId }. Đặt timeout: 0 để không bị ngắt khi file lớn.
 */
export async function uploadRawVideo(file, onProgress) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await client.post('/api/v1/videos/upload', formData, {
    timeout: 0,
    onUploadProgress: (evt) => {
      if (!onProgress || !evt.total) return;
      onProgress(Math.min(100, Math.round((evt.loaded * 100) / evt.total)));
    },
  });
  return res.data;
}

/**
 * Cập nhật thông tin và xuất bản bản nháp (DRAFT → PROCESSING, đẩy vào hàng đợi transcode).
 * Trả về { video, url }.
 */
export async function publishVideo(payload, thumbnailFile) {
    const formData = new FormData();
    formData.append(
        'request',
        new Blob([JSON.stringify(payload)], { type: 'application/json' })
    );
    if (thumbnailFile) {
        formData.append('thumbnailFile', thumbnailFile);
    }
    const res = await client.put('/api/v1/videos/publish', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
}

/** Yêu cầu chuyển mã lại cho video ở trạng thái FAILED. Trả về { video, url }. */
export async function retryTranscode(videoId) {
  return (await client.post(`/api/v1/videos/${videoId}/retry-transcode`)).data;
}

/** Video của một kênh, mới nhất trước. Trả { items: VideoCard[], hasMore }. */
export async function getChannelVideos(channelId, page = 0, size = 24) {
  return (await client.get(`/api/v1/videos/by-channel/${channelId}`, { params: { page, size } })).data;
}

/** Thích / bỏ thích. Trả { liked, likeCount }. */
export async function getLike(videoId) {
  return (await client.get(`/api/v1/videos/${videoId}/like`)).data;
}
export async function toggleLike(videoId) {
  return (await client.post(`/api/v1/videos/${videoId}/like`)).data;
}

/** Lấy tiến độ và vị trí xem dở gần nhất của user hiện tại. */
export async function getProgress(videoId) {
  return (await client.get(`/api/v1/videos/${videoId}/progress`)).data;
}

/** Ghi tiến độ xem (WatchHistory), watchedSeconds = số giây xem thêm từ lần gửi trước (server cộng dồn), positionSeconds = vị trí hiện tại. */
export async function sendProgress(videoId, watchedSeconds, positionSeconds) {
  return (await client.post(`/api/v1/videos/${videoId}/progress`, { watchedSeconds, positionSeconds })).data;
}

/** Ghi nhận lượt xem chung cho cả user và khách (lưu tạm vào Redis, không lưu WatchHistory). */
export async function recordView(videoId) {
  return client.post(`/api/v1/videos/${videoId}/view`);
}
