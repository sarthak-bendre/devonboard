// Small display helpers used across pages.

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export const formatDate = (value) => (value ? dateFormat.format(new Date(value)) : '-');
export const formatDateTime = (value) => (value ? dateTimeFormat.format(new Date(value)) : '-');

/** "3 hours ago", "yesterday"... */
export function formatRelative(value) {
  if (!value) return '-';
  const seconds = (new Date(value).getTime() - Date.now()) / 1000;
  const units = [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relativeFormat.format(Math.round(seconds / size), unit);
  }
  return 'just now';
}

/** 51 → "2.1 days", 5.5 → "5.5 hours". */
export function formatHours(hours) {
  if (hours === null || hours === undefined) return '-';
  if (hours >= 48) return `${(hours / 24).toFixed(1)} days`;
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

/** 90 → "1 h 30 min" */
export function formatMinutes(minutes) {
  if (!minutes) return '-';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export const STEP_TYPE_LABEL = { setup: 'Setup', reading: 'Reading', task: 'Task' };
