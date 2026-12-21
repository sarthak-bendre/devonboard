const TONES = {
  error: 'bg-rose-50 text-rose-800 ring-rose-200',
  success: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  info: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  warning: 'bg-amber-50 text-amber-900 ring-amber-200',
};

/** A message box. Errors are announced to screen readers immediately (role="alert"). */
export default function Alert({ tone = 'info', title, children, action, className = '' }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg p-3 text-sm ring-1 ring-inset ${TONES[tone]} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          {title && <p className="font-semibold">{title}</p>}
          {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}
