import { Link } from 'react-router-dom';
import Spinner from './Spinner.jsx';

const VARIANTS = {
  primary: 'bg-accent text-white hover:bg-accent-hover shadow-[0_4px_14px_rgba(79,70,229,0.25)]',
  secondary: 'bg-surface-2 text-fg hover:bg-surface-3 border border-line',
  ghost: 'text-muted hover:text-fg hover:bg-surface-2',
  danger: 'bg-danger/10 text-danger-fg border border-danger/30 hover:bg-danger/20',
  'danger-solid': 'bg-danger text-white hover:bg-danger-fg',
  success: 'bg-success/10 text-success-fg border border-success/30 hover:bg-success/20',
  info: 'bg-info/10 text-info-fg border border-info/30 hover:bg-info/20',
};
const SIZES = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-12 px-6 text-[15px] gap-2 rounded-xl',
  icon: 'h-10 w-10 rounded-full justify-center',
};

/** Nút dùng chung. Có `to` → render Link. `loading` → hiện spinner và khóa nút. */
export default function Button({
  variant = 'primary', size = 'md', loading = false, disabled, icon: Icon, to, className = '', children, ...rest
}) {
  const cls = `inline-flex items-center justify-center font-semibold whitespace-nowrap transition-colors duration-150
    focus-visible:outline-none focus-visible:shadow-glow disabled:opacity-50 disabled:cursor-not-allowed
    ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
  const content = (
    <>
      {loading ? <Spinner className="w-4 h-4" /> : Icon && <Icon className={size === 'sm' ? 'w-4 h-4 shrink-0' : 'w-[18px] h-[18px] shrink-0'} />}
      {children}
    </>
  );
  if (to) return <Link to={to} className={cls} {...rest}>{content}</Link>;
  return (
    <button type="button" className={cls} disabled={disabled || loading} {...rest}>
      {content}
    </button>
  );
}
