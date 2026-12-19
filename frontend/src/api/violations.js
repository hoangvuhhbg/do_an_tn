import client from './client';

/** Lý do báo cáo cố định (quyết định C2) — khớp enum ViolationReason ở backend. */
export const VIOLATION_REASONS = [
  { value: 'COPYRIGHT', label: 'Copyright infringement' },
  { value: 'NOT_FOR_CHILDREN', label: 'Not suitable for children' },
  { value: 'VIOLENCE', label: 'Violent content' },
  { value: 'SPAM', label: 'Spam' },
  { value: 'OTHER', label: 'Other' },
];

export async function reportVideo(videoId, reason, description) {
  return (await client.post(`/api/v1/videos/${videoId}/violations`, { reason, description })).data;
}
