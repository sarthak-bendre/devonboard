/** Accessible progress bar (screen readers announce "Onboarding progress, 50%"). */
export default function ProgressBar({ value, label = 'Progress' }) {
  const percent = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
    >
      <div
        className={`h-full rounded-full transition-all ${percent === 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
