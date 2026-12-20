import client from './client';

/** API quản lý vi phạm, chỉ ADMIN. Không truyền status thì lấy tất cả. */
export const listViolations = async (status) =>
  (await client.get('/api/v1/admin/violations', { params: status ? { status } : {} })).data;
export const getViolationVideo = async (id) => (await client.get(`/api/v1/admin/violations/${id}/video`)).data;
/** Khóa video (không xóa hẳn) và đóng mọi báo cáo đang chờ của video đó. */
export const resolveViolation = async (id, adminNote) =>
  (await client.post(`/api/v1/admin/violations/${id}/resolve`, { adminNote })).data;
/** Bác bỏ báo cáo, video giữ nguyên. */
export const rejectViolation = async (id, adminNote) =>
  (await client.post(`/api/v1/admin/violations/${id}/reject`, { adminNote })).data;
