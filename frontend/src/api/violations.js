import client from './client';

/** Lý do báo cáo cố định (quyết định C2) — khớp enum ViolationReason ở backend. */
export const VIOLATION_REASONS = [
  { value: 'COPYRIGHT', label: 'Vi phạm bản quyền' },
  { value: 'NOT_FOR_CHILDREN', label: 'Không phù hợp với trẻ em' },
  { value: 'VIOLENCE', label: 'Nội dung bạo lực' },
  { value: 'SPAM', label: 'Spam' },
  { value: 'OTHER', label: 'Khác' },
];

export async function reportVideo(videoId, reason, description) {
  return (await client.post(`/api/v1/videos/${videoId}/violations`, { reason, description })).data;
}
