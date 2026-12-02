const TONES = {
  neutral: 'bg-surface-3 text-muted border-line',
  accent: 'bg-accent-soft text-accent border-accent/30',
  success: 'bg-success/10 text-success-fg border-success/30',
  warning: 'bg-warning/10 text-warning-fg border-warning/30',
  danger: 'bg-danger/10 text-danger-fg border-danger/30',
  info: 'bg-info/10 text-info-fg border-info/30',
  purple: 'bg-purple-500/10 text-purple-fg border-purple-500/30',
};

export default function Badge({ tone = 'neutral', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}
