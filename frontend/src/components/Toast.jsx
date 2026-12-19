import { IconAlert, IconCheckCircle, IconInfo, IconX, IconXCircle } from './icons.jsx';

const STYLES = {
  success: { icon: IconCheckCircle, color: 'text-success', bar: 'bg-success' },
  error: { icon: IconXCircle, color: 'text-danger', bar: 'bg-danger' },
  warning: { icon: IconAlert, color: 'text-warning', bar: 'bg-warning' },
  info: { icon: IconInfo, color: 'text-info', bar: 'bg-info' },
};

/** Một thông báo; action = { label, onClick } (tùy chọn). Danh sách do ToastContext quản lý. */
export default function Toast({ type = 'info', message, action, onClose }) {
  const s = STYLES[type];
  const Icon = s.icon;
  return (
    <div className="relative overflow-hidden flex items-start gap-3 bg-surface border border-line rounded-xl shadow-pop px-4 py-3.5 animate-slide-in-right">
      <span className={`absolute left-0 inset-y-0 w-1 ${s.bar}`} />
      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${s.color}`} />
      <div className="flex-1 text-sm leading-relaxed">
        {message}
        {action && (
          <button onClick={() => { action.onClick(); onClose(); }} className="block mt-1 font-semibold text-accent hover:underline">
            {action.label}
          </button>
        )}
      </div>
      <button onClick={onClose} className="text-subtle hover:text-fg" aria-label="Dismiss notification"><IconX className="w-4 h-4" /></button>
    </div>
  );
}
