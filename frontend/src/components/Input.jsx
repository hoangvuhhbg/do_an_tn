import { forwardRef, useId } from 'react';

const base = `w-full bg-surface-2 border border-line rounded-lg px-3.5 text-sm text-fg placeholder:text-subtle
  transition-colors focus:outline-none focus:border-accent focus:shadow-glow disabled:opacity-60`;

function Field({ id, label, error, hint, children }) {
  return (
    <div className="space-y-1.5">
      {label && <label htmlFor={id} className="block text-[13px] font-medium text-muted">{label}</label>}
      {children}
      {error ? <p className="text-xs text-danger-fg">{error}</p> : hint && <p className="text-xs text-subtle">{hint}</p>}
    </div>
  );
}

/** Ô nhập có nhãn, thông báo lỗi, phần tử bên phải (vd. nút hiện mật khẩu). */
const Input = forwardRef(function Input({ label, error, hint, right, className = '', ...rest }, ref) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <input ref={ref} id={id} className={`${base} h-11 ${right ? 'pr-11' : ''} ${error ? 'border-danger' : ''} ${className}`} {...rest} />
        {right && <div className="absolute inset-y-0 right-0 flex items-center pr-2">{right}</div>}
      </div>
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, className = '', ...rest }, ref) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <textarea ref={ref} id={id} className={`${base} py-2.5 min-h-[96px] resize-y ${className}`} {...rest} />
    </Field>
  );
});

export default Input;
