import { useEffect, useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../Button.jsx';
import { Textarea } from '../Input.jsx';
import { VIOLATION_REASONS, reportVideo } from '../../api/violations';
import { errorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext.jsx';

const MAX = 1000; // khớp ViolationService.MAX_TEXT

/** Hộp "Báo cáo video" (quyết định C1, C2): chọn 1 trong 5 lý do + mô tả. */
export default function ReportModal({ open, onClose, videoId, videoTitle }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) { setReason(''); setDescription(''); }
  }, [open]);

  async function submit() {
    setLoading(true);
    try {
      await reportVideo(videoId, reason, description.trim() || null);
      toast.success('Report submitted. An administrator will review it soon.');
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, { 409: 'You already reported this video and the report is pending.' }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={loading ? undefined : onClose} title="Report video"
      subtitle={videoTitle ? `“${videoTitle}”` : undefined}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button onClick={submit} loading={loading} disabled={!reason}>Submit report</Button>
        </>
      )}>
      <p className="text-sm text-muted mb-3">What is wrong with this video?</p>
      <div className="space-y-1.5">
        {VIOLATION_REASONS.map((r) => (
          <label key={r.value}
            className={`flex items-center gap-3 px-3.5 py-3 rounded-lg border cursor-pointer transition-colors
              ${reason === r.value ? 'border-accent bg-accent-soft' : 'border-line hover:bg-surface-2'}`}>
            <input type="radio" name="reason" value={r.value} checked={reason === r.value}
              onChange={() => setReason(r.value)} className="accent-[#4F46E5] w-4 h-4" />
            <span className="text-sm">{r.label}</span>
          </label>
        ))}
      </div>
      <div className="mt-4">
        <Textarea label="Additional details (optional)" maxLength={MAX} value={description}
          onChange={(e) => setDescription(e.target.value)} placeholder="Describe the violation, e.g. the timestamp in the video…"
          hint={`${description.length}/${MAX} characters`} />
      </div>
    </Modal>
  );
}
