const TONES = {
  neutral: 'bg-surface-3 text-muted border-line',
  accent: 'bg-accent-soft text-accent border-accent/30',
  success: 'bg-success/10 text-green-400 border-success/30',
  warning: 'bg-warning/10 text-amber-400 border-warning/30',
  danger: 'bg-danger/10 text-red-400 border-danger/30',
  info: 'bg-info/10 text-blue-400 border-info/30',
  purple: 'bg-purple-500/10 text-purple-300 border-purple-500/30',
};

export default function Badge({ tone = 'neutral', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}
