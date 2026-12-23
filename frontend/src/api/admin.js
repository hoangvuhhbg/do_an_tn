import client from './client';

/** API quản lý vi phạm, chỉ ADMIN. Không truyền status thì lấy tất cả. */
export const listViolations = async (status, reporterId) =>
  (await client.get('/api/v1/admin/violations', { params: { status: status || undefined, reporterId: reporterId || undefined } })).data;
/** Xếp hạng người báo cáo sai nhiều nhất trong 30 ngày. */
export const listFalseReporters = async () => (await client.get('/api/v1/admin/violations/reporters')).data;
/** Số liệu trang thống kê, 30 ngày gần nhất. */
export const getReportStats = async () => (await client.get('/api/v1/admin/violations/stats')).data;
export const getViolationVideo = async (id) => (await client.get(`/api/v1/admin/violations/${id}/video`)).data;
/** Khóa video (không xóa hẳn) và đóng mọi báo cáo đang chờ của video đó. */
export const resolveViolation = async (id, adminNote) =>
  (await client.post(`/api/v1/admin/violations/${id}/resolve`, { adminNote })).data;
/** Bác bỏ báo cáo, video giữ nguyên. abusive: người báo cáo cố tình báo sai. */
export const rejectViolation = async (id, adminNote, abusive = false) =>
  (await client.post(`/api/v1/admin/violations/${id}/reject`, { adminNote, abusive })).data;

/** Thống kê upload và tỉ lệ thành công/lỗi cho Admin. */
export const getUploadStats = async (days = 30) =>
  (await client.get('/api/v1/admin/uploads/stats', { params: { days } })).data;

/** Danh sách lịch sử video upload/transcode bị lỗi (FAILED). */
export const listFailedUploads = async (limit = 50) =>
  (await client.get('/api/v1/admin/uploads/failed', { params: { limit } })).data;
