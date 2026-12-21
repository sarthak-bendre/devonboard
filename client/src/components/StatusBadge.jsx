const STYLES = {
  locked: 'bg-slate-100 text-slate-600',
  available: 'bg-indigo-100 text-indigo-700',
  done: 'bg-emerald-100 text-emerald-700',
  blocked: 'bg-amber-100 text-amber-800',
  setup: 'bg-sky-100 text-sky-700',
  reading: 'bg-violet-100 text-violet-700',
  task: 'bg-slate-100 text-slate-700',
};

const LABELS = {
  locked: 'Locked',
  available: 'Available',
  done: 'Done',
  blocked: 'Blocked',
  setup: 'Setup',
  reading: 'Reading',
  task: 'Task',
};

/** Small coloured label for a step status or step type. */
export default function StatusBadge({ value }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${STYLES[value] || STYLES.task}`}
    >
      {LABELS[value] || value}
    </span>
  );
}
