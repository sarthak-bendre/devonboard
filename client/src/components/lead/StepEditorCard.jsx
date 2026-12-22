// One step in the plan editor: a header row (number, title, badges, move/remove) and,
// when expanded, the step's form. All changes go back to usePlanEditor through callbacks.
import Button from '../Button';
import StatusBadge from '../StatusBadge';
import CheckboxList from './CheckboxList';
import { formatMinutes } from '../../utils/format';

const STEP_TYPES = [
  { value: 'setup', label: 'Setup' },
  { value: 'reading', label: 'Reading' },
  { value: 'task', label: 'Task' },
];

export default function StepEditorCard({
  step,
  index,
  steps,
  docs,
  errors,
  onUpdate,
  onToggleDependency,
  onToggleDocRef,
  onMove,
  onRemove,
}) {
  const stepErrors = errors[index] || {};
  const otherSteps = steps.filter((item) => item.key !== step.key);
  const dependencyTitles = step.dependsOnKeys
    .map((key) => steps.findIndex((item) => item.key === key))
    .filter((position) => position >= 0)
    .map((position) => `#${position + 1}`);
  const hasErrors = Object.keys(stepErrors).length > 0;

  const dependencyItems = otherSteps.map((other) => {
    const position = steps.findIndex((item) => item.key === other.key) + 1;
    return {
      id: other.key,
      label: `#${position} ${other.title || 'Untitled step'}`,
    };
  });
  const docItems = docs.map((doc) => ({
    id: doc._id,
    label: doc.title,
  }));

  return (
    <li
      className={`rounded-xl border bg-white ${hasErrors ? 'border-rose-300' : 'border-slate-200'}`}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
          {index + 1}
        </span>
        <button
          type="button"
          onClick={() => onUpdate(step.key, { expanded: !step.expanded })}
          aria-expanded={step.expanded}
          className="min-w-0 flex-1 text-left"
        >
          <span className="block truncate font-medium text-slate-900">
            {step.title || <span className="text-slate-400">Untitled step</span>}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <StatusBadge value={step.type} />
            <span>{formatMinutes(Number(step.estimatedMinutes))}</span>
            {dependencyTitles.length > 0 && <span>after {dependencyTitles.join(', ')}</span>}
            {step.docRefs.length > 0 && (
              <span>
                {step.docRefs.length} doc{step.docRefs.length === 1 ? '' : 's'}
              </span>
            )}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            aria-label={`Move step ${index + 1} up`}
          >
            ↑
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMove(index, 1)}
            disabled={index === steps.length - 1}
            aria-label={`Move step ${index + 1} down`}
          >
            ↓
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onRemove(step.key)}
            disabled={steps.length === 1}
            aria-label={`Remove step ${index + 1}`}
          >
            ✕
          </Button>
        </div>
      </div>

      {step.expanded && (
        <div className="grid gap-4 border-t border-slate-100 px-4 py-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor={`step-title-${step.key}`}
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Step title
            </label>
            <input
              id={`step-title-${step.key}`}
              value={step.title}
              onChange={(event) => onUpdate(step.key, { title: event.target.value })}
              placeholder="Run the backend locally"
              aria-invalid={stepErrors.title ? 'true' : 'false'}
              className={`block w-full rounded-lg border px-3 py-2 text-sm ${stepErrors.title ? 'border-rose-400' : 'border-slate-300'}`}
            />
            {stepErrors.title && <p className="mt-1.5 text-sm text-rose-600">{stepErrors.title}</p>}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor={`step-description-${step.key}`}
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Instructions
            </label>
            <textarea
              id={`step-description-${step.key}`}
              rows={3}
              value={step.description}
              onChange={(event) => onUpdate(step.key, { description: event.target.value })}
              placeholder="What should the developer do, and how do they know it worked?"
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor={`step-type-${step.key}`}
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Type
            </label>
            <select
              id={`step-type-${step.key}`}
              value={step.type}
              onChange={(event) => onUpdate(step.key, { type: event.target.value })}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {STEP_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={`step-minutes-${step.key}`}
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Estimated minutes
            </label>
            <input
              id={`step-minutes-${step.key}`}
              type="number"
              min={0}
              max={10000}
              value={step.estimatedMinutes}
              onChange={(event) => onUpdate(step.key, { estimatedMinutes: event.target.value })}
              aria-invalid={stepErrors.estimatedMinutes ? 'true' : 'false'}
              className={`block w-full rounded-lg border px-3 py-2 text-sm ${stepErrors.estimatedMinutes ? 'border-rose-400' : 'border-slate-300'}`}
            />
            {stepErrors.estimatedMinutes && (
              <p className="mt-1.5 text-sm text-rose-600">{stepErrors.estimatedMinutes}</p>
            )}
          </div>

          <CheckboxList
            legend="Must be done after"
            items={dependencyItems}
            isChecked={(dependencyKey) => step.dependsOnKeys.includes(dependencyKey)}
            emptyText="Add more steps to set dependencies."
            error={stepErrors.dependsOn}
            onToggle={(dependencyKey) => onToggleDependency(step.key, dependencyKey)}
          />
          <CheckboxList
            legend="Docs to read"
            items={docItems}
            isChecked={(docId) => step.docRefs.includes(docId)}
            emptyText="This project has no docs yet."
            onToggle={(docId) => onToggleDocRef(step.key, docId)}
          />
        </div>
      )}
    </li>
  );
}
