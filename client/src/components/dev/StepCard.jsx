// One step of a developer's plan. What it shows depends on the step's status:
//   locked    → which steps must be done first
//   available → instructions, linked docs, "Mark done" and "I'm blocked"
//   blocked   → the note the developer wrote; the lead resolves it from their dashboard
//   done      → when it was completed
// The server decides every status; this component only displays it and sends actions.
import { useId, useState } from 'react';
import { Link } from 'react-router';
import Alert from '../Alert';
import Button from '../Button';
import MarkdownView from '../MarkdownView';
import StatusBadge from '../StatusBadge';
import { formatDateTime, formatMinutes, formatRelative } from '../../utils/format';

const NOTE_MIN = 3;
const NOTE_MAX = 500;

function BlockForm({ onSubmit, onCancel }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const id = useId(); // unique ids even if several steps show this form

  const submit = async (event) => {
    event.preventDefault();
    const trimmed = note.trim();
    if (trimmed.length < NOTE_MIN) {
      setError(`Describe the problem in at least ${NOTE_MIN} characters`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-2 rounded-lg bg-slate-50 p-3">
      <label htmlFor={`${id}-note`} className="block text-sm font-medium text-slate-700">
        What is blocking you?
      </label>
      <textarea
        id={`${id}-note`}
        rows={3}
        maxLength={NOTE_MAX}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="e.g. npm install fails with EACCES on the payments-sdk package"
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={`${id}-help`}
        className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
      />
      <p id={`${id}-help`} className="text-xs text-slate-500">
        Your team lead sees this note on their dashboard. {note.length}/{NOTE_MAX}
      </p>
      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={busy}>
          Report blocker
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default function StepCard({
  step,
  index,
  stepsById,
  isCurrent,
  expanded,
  onToggle,
  onComplete,
  onBlock,
  askLink,
}) {
  const [blocking, setBlocking] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState(null);

  const pendingDeps = step.dependsOn
    .map((id) => stepsById.get(String(id)))
    .filter((dep) => dep && dep.status !== 'done');

  const complete = async () => {
    setCompleting(true);
    setError(null);
    try {
      await onComplete(step._id);
    } catch (err) {
      setError(err.message);
      setCompleting(false);
    }
  };

  const block = async (note) => {
    await onBlock(step._id, note); // errors are shown by BlockForm
    setBlocking(false);
  };

  const panelId = `step-panel-${step._id}`;

  return (
    <li
      className={`rounded-xl border bg-white ${isCurrent ? 'border-indigo-300 ring-1 ring-indigo-200' : 'border-slate-200'}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span
          className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
            step.status === 'done'
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-slate-100 text-slate-600'
          }`}
          aria-hidden="true"
        >
          {step.status === 'done' ? '✓' : index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate font-medium ${step.status === 'locked' ? 'text-slate-500' : 'text-slate-900'}`}
          >
            {step.title}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <StatusBadge value={step.status} />
            <StatusBadge value={step.type} />
            <span>{formatMinutes(step.estimatedMinutes)}</span>
            {isCurrent && <span className="font-medium text-indigo-700">Up next</span>}
          </span>
        </span>
        <span aria-hidden="true" className="text-slate-400">
          {expanded ? '▴' : '▾'}
        </span>
      </button>

      {expanded && (
        <div id={panelId} className="space-y-4 border-t border-slate-100 px-4 py-4">
          {step.status === 'locked' && pendingDeps.length > 0 && (
            <Alert tone="info" title="Locked">
              Finish these first: {pendingDeps.map((dep) => dep.title).join(', ')}.
            </Alert>
          )}

          {step.status === 'blocked' && (
            <Alert
              tone="warning"
              title={`You reported a blocker ${formatRelative(step.blockedAt)}`}
            >
              <p>“{step.blockerNote}”</p>
              <p className="mt-1">
                Your team lead sees this on their dashboard and will mark it resolved. Meanwhile,
                try{' '}
                <Link to={askLink} className="font-medium underline">
                  asking the docs
                </Link>
                .
              </p>
            </Alert>
          )}

          {step.status === 'done' && (
            <p className="text-sm text-emerald-700">Completed {formatDateTime(step.completedAt)}</p>
          )}

          {step.description ? (
            <MarkdownView>{step.description}</MarkdownView>
          ) : (
            <p className="text-sm text-slate-500">No extra instructions for this step.</p>
          )}

          {step.docRefs.length > 0 && (
            <div>
              <p className="text-sm font-medium text-slate-700">Docs for this step</p>
              <ul className="mt-1 space-y-1">
                {step.docRefs.map((doc) => (
                  <li key={doc._id}>
                    <Link
                      to={`/dev/docs/${doc._id}`}
                      className="text-sm text-indigo-600 hover:underline"
                    >
                      {doc.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && <Alert tone="error">{error}</Alert>}

          {step.status === 'available' &&
            (blocking ? (
              <BlockForm onSubmit={block} onCancel={() => setBlocking(false)} />
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button onClick={complete} loading={completing}>
                  {step.type === 'reading' ? 'Mark as read' : 'Mark done'}
                </Button>
                <Button variant="secondary" onClick={() => setBlocking(true)} disabled={completing}>
                  I’m blocked
                </Button>
              </div>
            ))}
        </div>
      )}
    </li>
  );
}
