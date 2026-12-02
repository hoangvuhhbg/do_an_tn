import client from './client';

/** API quản trị vi phạm (role ADMIN). status: PENDING | RESOLVED | REJECTED | undefined (tất cả). */
export const listViolations = async (status) =>
  (await client.get('/api/v1/admin/violations', { params: status ? { status } : {} })).data;
export const getViolationVideo = async (id) => (await client.get(`/api/v1/admin/violations/${id}/video`)).data;
/** "Xóa video" = xóa mềm: video → BLOCKED, mọi báo cáo chờ của video → RESOLVED. */
export const resolveViolation = async (id, adminNote) =>
  (await client.post(`/api/v1/admin/violations/${id}/resolve`, { adminNote })).data;
/** "Không vi phạm": báo cáo → REJECTED, video giữ nguyên. */
export const rejectViolation = async (id, adminNote) =>
  (await client.post(`/api/v1/admin/violations/${id}/reject`, { adminNote })).data;
