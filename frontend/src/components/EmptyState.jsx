import { IconFilm } from './icons.jsx';

/** Trạng thái trống / lỗi: icon, tiêu đề, mô tả, nút hành động. */
export default function EmptyState({ icon: Icon = IconFilm, title, description, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center py-16 px-6 ${className}`}>
      <div className="grid place-items-center w-16 h-16 rounded-2xl bg-surface-2 border border-line text-muted mb-5">
        <Icon className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="text-sm text-muted mt-1.5 max-w-md leading-relaxed">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
