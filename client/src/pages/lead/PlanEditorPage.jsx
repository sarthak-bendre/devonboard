// Create or edit an onboarding plan: title, description and an ordered list of steps.
// Each step has a type, estimated time, the steps it depends on and linked docs.
//
// How dependencies are kept while editing: every step gets a client-side `key` that never
// changes (the step _id for saved steps, a random id for new ones). Dependencies point to
// keys, so moving or deleting steps cannot mix them up. Only when saving are keys turned
// into POSITIONS, which is what the API expects (dependsOn: [0, 2]).
//
// NOTE: this component is intentionally large (state, validation, saving and all step
// markup in one file). It is the target of Code0 task 6: "refactor a large component".
import { useCallback, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router';
import { plansApi } from '../../api/plans.api';
import { docsApi } from '../../api/docs.api';
import { useAsync } from '../../hooks/useAsync';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import ConfirmDialog from '../../components/ConfirmDialog';
import LoadState from '../../components/LoadState';
import StatusBadge from '../../components/StatusBadge';
import PlanAssignments from '../../components/lead/PlanAssignments';
import { formatMinutes } from '../../utils/format';

const STEP_TYPES = [
  { value: 'setup', label: 'Setup' },
  { value: 'reading', label: 'Reading' },
  { value: 'task', label: 'Task' },
];

const newKey = () => crypto.randomUUID();

const emptyStep = () => ({
  key: newKey(),
  _id: undefined,
  title: '',
  description: '',
  type: 'setup',
  estimatedMinutes: 30,
  dependsOnKeys: [],
  docRefs: [],
  expanded: true,
});

// API plan → editor state (dependsOn ids → keys; the key of a saved step is its _id).
function toEditorState(plan) {
  if (!plan) return { title: '', description: '', steps: [emptyStep()] };
  return {
    title: plan.title,
    description: plan.description || '',
    steps: [...plan.steps]
      .sort((a, b) => a.order - b.order)
      .map((step) => ({
        key: step._id,
        _id: step._id,
        title: step.title,
        description: step.description || '',
        type: step.type,
        estimatedMinutes: step.estimatedMinutes ?? 0,
        dependsOnKeys: step.dependsOn.map(String),
        docRefs: step.docRefs.map(String),
        expanded: false,
      })),
  };
}

function PlanEditor({ projectId, plan, docs, onSaved }) {
  const navigate = useNavigate();
  const initial = toEditorState(plan);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [steps, setSteps] = useState(initial.steps);
  const [errors, setErrors] = useState({ title: null, steps: {} }); // steps: { [index]: { field: msg } }
  const [formError, setFormError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const totalMinutes = steps.reduce((sum, s) => sum + (Number(s.estimatedMinutes) || 0), 0);

  // ---- editing helpers ----
  const changed = () => {
    setDirty(true);
    setSuccess(null);
  };

  const updateStep = (key, changes) => {
    setSteps((current) => current.map((s) => (s.key === key ? { ...s, ...changes } : s)));
    changed();
  };

  const addStep = () => {
    setSteps((current) => [...current.map((s) => ({ ...s, expanded: false })), emptyStep()]);
    changed();
  };

  const removeStep = (key) => {
    // Also remove the deleted step from every other step's dependencies.
    setSteps((current) =>
      current
        .filter((s) => s.key !== key)
        .map((s) => ({ ...s, dependsOnKeys: s.dependsOnKeys.filter((k) => k !== key) }))
    );
    setErrors((e) => ({ ...e, steps: {} }));
    changed();
  };

  const moveStep = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    setSteps((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setErrors((e) => ({ ...e, steps: {} })); // error positions no longer match
    changed();
  };

  const toggleInList = (list, value) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  // ---- validation (same rules as the API, so most errors show before saving) ----
  const validate = () => {
    const next = { title: null, steps: {} };
    if (title.trim().length < 2) next.title = 'Title must be at least 2 characters';
    steps.forEach((step, index) => {
      if (step.title.trim().length < 2) {
        next.steps[index] = { title: 'Step title must be at least 2 characters' };
      }
      const minutes = Number(step.estimatedMinutes);
      if (!Number.isInteger(minutes) || minutes < 0 || minutes > 10000) {
        next.steps[index] = { ...next.steps[index], estimatedMinutes: 'Use 0–10000 minutes' };
      }
    });
    setErrors(next);
    if (next.title || Object.keys(next.steps).length > 0) {
      // Open the steps with errors so the messages are visible.
      setSteps((current) => current.map((s, i) => (next.steps[i] ? { ...s, expanded: true } : s)));
      return false;
    }
    return true;
  };

  // ---- save ----
  const toPayload = () => ({
    title: title.trim(),
    description: description.trim(),
    steps: steps.map((step) => ({
      ...(step._id ? { _id: step._id } : {}),
      title: step.title.trim(),
      description: step.description.trim(),
      type: step.type,
      estimatedMinutes: Number(step.estimatedMinutes) || 0,
      dependsOn: step.dependsOnKeys
        .map((key) => steps.findIndex((s) => s.key === key))
        .filter((position) => position >= 0),
      docRefs: step.docRefs,
    })),
  });

  // API errors look like { field: 'steps.2.dependsOn', message } → show under step 3.
  const applyServerErrors = (err) => {
    const next = { title: null, steps: {} };
    for (const { field, message } of err.fieldErrors) {
      const match = /^steps\.(\d+)\.(\w+)$/.exec(field);
      if (match) {
        const index = Number(match[1]);
        next.steps[index] = { ...next.steps[index], [match[2]]: message };
      } else if (field === 'title') {
        next.title = message;
      }
    }
    setErrors(next);
    setSteps((current) => current.map((s, i) => (next.steps[i] ? { ...s, expanded: true } : s)));
  };

  const save = async (event) => {
    event.preventDefault();
    setFormError(null);
    setSuccess(null);
    if (!validate()) return;

    setSaving(true);
    try {
      if (plan) {
        const saved = await plansApi.update(plan._id, toPayload());
        setSteps(toEditorState(saved).steps); // new steps now have real ids
        setDirty(false);
        setSuccess('Plan saved. Assigned developers were updated.');
        onSaved();
      } else {
        const saved = await plansApi.create(projectId, toPayload());
        navigate(`../${saved._id}`, { replace: true, relative: 'path' });
      }
    } catch (err) {
      setFormError(err.message);
      applyServerErrors(err);
    } finally {
      setSaving(false);
    }
  };

  // ---- render ----
  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to=".." relative="path" className="text-sm text-slate-500 hover:text-slate-800">
          ← Plans
        </Link>
        <div className="flex gap-2">
          {plan && (
            <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
              Delete plan
            </Button>
          )}
          <Button type="submit" loading={saving} disabled={plan && !dirty}>
            {plan ? 'Save plan' : 'Create plan'}
          </Button>
        </div>
      </div>

      {formError && <Alert tone="error">{formError}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <label htmlFor="plan-title" className="mb-1.5 block text-sm font-medium text-slate-700">
            Plan title
          </label>
          <input
            id="plan-title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              changed();
            }}
            placeholder="Backend onboarding"
            aria-invalid={errors.title ? 'true' : 'false'}
            className={`block w-full rounded-lg border px-3 py-2 text-sm ${errors.title ? 'border-rose-400' : 'border-slate-300'}`}
          />
          {errors.title && <p className="mt-1.5 text-sm text-rose-600">{errors.title}</p>}
        </div>
        <div>
          <label
            htmlFor="plan-description"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Description
          </label>
          <textarea
            id="plan-description"
            rows={2}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              changed();
            }}
            placeholder="Everything a new backend developer needs in the first week."
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Steps ({steps.length})</h2>
          <span className="text-sm text-slate-500">Total about {formatMinutes(totalMinutes)}</span>
        </div>

        <ol className="mt-4 space-y-3">
          {steps.map((step, index) => {
            const stepErrors = errors.steps[index] || {};
            const otherSteps = steps.filter((s) => s.key !== step.key);
            const depTitles = step.dependsOnKeys
              .map((key) => steps.findIndex((s) => s.key === key))
              .filter((i) => i >= 0)
              .map((i) => `#${i + 1}`);
            const hasErrors = Object.keys(stepErrors).length > 0;

            return (
              <li
                key={step.key}
                className={`rounded-xl border bg-white ${hasErrors ? 'border-rose-300' : 'border-slate-200'}`}
              >
                <div className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
                    {index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateStep(step.key, { expanded: !step.expanded })}
                    aria-expanded={step.expanded}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate font-medium text-slate-900">
                      {step.title || <span className="text-slate-400">Untitled step</span>}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <StatusBadge value={step.type} />
                      <span>{formatMinutes(Number(step.estimatedMinutes))}</span>
                      {depTitles.length > 0 && <span>after {depTitles.join(', ')}</span>}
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
                      onClick={() => moveStep(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move step ${index + 1} up`}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => moveStep(index, 1)}
                      disabled={index === steps.length - 1}
                      aria-label={`Move step ${index + 1} down`}
                    >
                      ↓
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeStep(step.key)}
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
                        onChange={(e) => updateStep(step.key, { title: e.target.value })}
                        placeholder="Run the backend locally"
                        aria-invalid={stepErrors.title ? 'true' : 'false'}
                        className={`block w-full rounded-lg border px-3 py-2 text-sm ${stepErrors.title ? 'border-rose-400' : 'border-slate-300'}`}
                      />
                      {stepErrors.title && (
                        <p className="mt-1.5 text-sm text-rose-600">{stepErrors.title}</p>
                      )}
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
                        onChange={(e) => updateStep(step.key, { description: e.target.value })}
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
                        onChange={(e) => updateStep(step.key, { type: e.target.value })}
                        className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {STEP_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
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
                        onChange={(e) => updateStep(step.key, { estimatedMinutes: e.target.value })}
                        aria-invalid={stepErrors.estimatedMinutes ? 'true' : 'false'}
                        className={`block w-full rounded-lg border px-3 py-2 text-sm ${stepErrors.estimatedMinutes ? 'border-rose-400' : 'border-slate-300'}`}
                      />
                      {stepErrors.estimatedMinutes && (
                        <p className="mt-1.5 text-sm text-rose-600">
                          {stepErrors.estimatedMinutes}
                        </p>
                      )}
                    </div>

                    <fieldset>
                      <legend className="mb-1.5 text-sm font-medium text-slate-700">
                        Must be done after
                      </legend>
                      {otherSteps.length === 0 ? (
                        <p className="text-sm text-slate-500">
                          Add more steps to set dependencies.
                        </p>
                      ) : (
                        <div className="max-h-40 space-y-1.5 overflow-auto rounded-lg border border-slate-200 p-2">
                          {otherSteps.map((other) => {
                            const position = steps.findIndex((s) => s.key === other.key) + 1;
                            return (
                              <label key={other.key} className="flex items-center gap-2 text-sm">
                                <input
                                  type="checkbox"
                                  checked={step.dependsOnKeys.includes(other.key)}
                                  onChange={() =>
                                    updateStep(step.key, {
                                      dependsOnKeys: toggleInList(step.dependsOnKeys, other.key),
                                    })
                                  }
                                  className="size-4 rounded border-slate-300"
                                />
                                <span className="truncate">
                                  #{position} {other.title || 'Untitled step'}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                      {stepErrors.dependsOn && (
                        <p className="mt-1.5 text-sm text-rose-600">{stepErrors.dependsOn}</p>
                      )}
                    </fieldset>

                    <fieldset>
                      <legend className="mb-1.5 text-sm font-medium text-slate-700">
                        Docs to read
                      </legend>
                      {docs.length === 0 ? (
                        <p className="text-sm text-slate-500">This project has no docs yet.</p>
                      ) : (
                        <div className="max-h-40 space-y-1.5 overflow-auto rounded-lg border border-slate-200 p-2">
                          {docs.map((doc) => (
                            <label key={doc._id} className="flex items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={step.docRefs.includes(doc._id)}
                                onChange={() =>
                                  updateStep(step.key, {
                                    docRefs: toggleInList(step.docRefs, doc._id),
                                  })
                                }
                                className="size-4 rounded border-slate-300"
                              />
                              <span className="truncate">{doc.title}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </fieldset>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <Button variant="secondary" className="mt-4 w-full" onClick={addStep}>
          + Add step
        </Button>
      </section>

      {plan && (
        <ConfirmDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          title={`Delete "${plan.title}"?`}
          confirmLabel="Delete plan"
          onConfirm={async () => {
            await plansApi.remove(plan._id);
            navigate('..', { replace: true, relative: 'path' });
          }}
        >
          <p>All developers assigned to this plan lose their progress on it.</p>
        </ConfirmDialog>
      )}
    </form>
  );
}

export default function PlanEditorPage() {
  const { project } = useOutletContext();
  const { planId } = useParams();
  const [assignmentsVersion, setAssignmentsVersion] = useState(0);

  const load = useCallback(
    () =>
      Promise.all([
        planId ? plansApi.get(planId) : Promise.resolve(null),
        docsApi.listForProject(project._id),
      ]).then(([plan, docs]) => ({ plan, docs })),
    [planId, project._id]
  );
  const state = useAsync(load);

  return (
    <LoadState {...state} label="Loading plan…">
      {({ plan, docs }) => (
        <div className="space-y-10">
          <PlanEditor
            key={planId || 'new'}
            projectId={project._id}
            plan={plan}
            docs={docs}
            onSaved={() => setAssignmentsVersion((v) => v + 1)}
          />
          {plan && (
            <PlanAssignments key={assignmentsVersion} plan={plan} members={project.members} />
          )}
        </div>
      )}
    </LoadState>
  );
}
