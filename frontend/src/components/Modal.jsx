import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Button from './Button.jsx';
import { IconAlert, IconX } from './icons.jsx';

/** Hộp thoại chung: đóng bằng Esc, bấm nền, hoặc nút X. */
export default function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-5xl' };
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-zinc-900/40 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div role="dialog" aria-modal="true"
        className={`relative w-full ${widths[size]} card shadow-pop animate-slide-up max-h-[90vh] flex flex-col`}>
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-line">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 -mr-1.5 rounded-full text-muted hover:text-fg hover:bg-surface-2" aria-label="Close">
            <IconX />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-line flex justify-end gap-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Hộp xác nhận (Xóa, Khóa video…). children: nội dung thêm như ô ghi chú. */
export function ConfirmModal({
  open, onClose, onConfirm, title, message, confirmText = 'Confirm', cancelText = 'Cancel',
  variant = 'danger', loading = false, children,
}) {
  const color = variant === 'danger' ? 'text-danger-fg bg-danger/10' : 'text-accent bg-accent-soft';
  return (
    <Modal open={open} onClose={loading ? undefined : onClose} title={title} size="sm"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>{cancelText}</Button>
          <Button variant={variant === 'danger' ? 'danger-solid' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmText}
          </Button>
        </>
      )}>
      <div className="flex gap-4">
        <div className={`shrink-0 grid place-items-center w-10 h-10 rounded-full ${color}`}><IconAlert /></div>
        <div className="space-y-4 flex-1 min-w-0">
          <div className="text-sm text-muted leading-relaxed">{message}</div>
          {children}
        </div>
      </div>
    </Modal>
  );
}
