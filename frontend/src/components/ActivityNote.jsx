import { IconSparkles } from './icons.jsx';

/** Ghi chú trên trang Lịch sử xem / Video đã thích: dữ liệu này là đầu vào của hệ gợi ý. */
export default function ActivityNote({ children }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-accent/25 bg-accent-soft px-4 py-3 text-sm">
      <IconSparkles className="w-5 h-5 text-accent shrink-0 mt-0.5" />
      <p className="text-fg/90 leading-relaxed">
        <b>We use this data to recommend videos to you.</b> {children}
      </p>
    </div>
  );
}
