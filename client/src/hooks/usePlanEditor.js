// All state and logic of the plan editor (PlanEditorPage only renders what this returns).
//
// How dependencies are kept while editing: every step gets a client-side `key` that never
// changes (the step _id for saved steps, a generated id for new ones). Dependencies point to
// keys, so moving or deleting steps cannot mix them up. Only when saving are keys turned
// into POSITIONS, which is what the API expects (dependsOn: [0, 2]).
import { useId, useState } from 'react';
import { plansApi } from '../api/plans.api';

const newKey = () => crypto.randomUUID();

const emptyStep = (key = newKey()) => ({
  key,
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
function toEditorState(plan, firstStepKey) {
  if (!plan) return { title: '', description: '', steps: [emptyStep(firstStepKey)] };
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

function toggleInList(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function usePlanEditor({ plan, projectId, onCreated, onSaved }) {
  // useId instead of crypto.randomUUID() for the first new step: render must stay pure
  // (React Compiler rule), and the initial state is computed during the first render.
  const firstStepKey = useId();
  const [initial] = useState(() => toEditorState(plan, firstStepKey));
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [steps, setSteps] = useState(initial.steps);
  const [errors, setErrors] = useState({ title: null, steps: {} });
  const [formError, setFormError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const totalMinutes = steps.reduce((sum, step) => sum + (Number(step.estimatedMinutes) || 0), 0);

  const changed = () => {
    setDirty(true);
    setSuccess(null);
  };

  const changeTitle = (value) => {
    setTitle(value);
    changed();
  };

  const changeDescription = (value) => {
    setDescription(value);
    changed();
  };

  const updateStep = (key, changes) => {
    setSteps((current) =>
      current.map((step) => (step.key === key ? { ...step, ...changes } : step))
    );
    changed();
  };

  const toggleDependency = (key, dependencyKey) => {
    const step = steps.find((item) => item.key === key);
    if (step) updateStep(key, { dependsOnKeys: toggleInList(step.dependsOnKeys, dependencyKey) });
  };

  const toggleDocRef = (key, docId) => {
    const step = steps.find((item) => item.key === key);
    if (step) updateStep(key, { docRefs: toggleInList(step.docRefs, docId) });
  };

  const addStep = () => {
    const newStep = emptyStep();
    setSteps((current) => [...current.map((step) => ({ ...step, expanded: false })), newStep]);
    changed();
  };

  const removeStep = (key) => {
    // Also remove the deleted step from every other step's dependencies.
    setSteps((current) =>
      current
        .filter((step) => step.key !== key)
        .map((step) => ({
          ...step,
          dependsOnKeys: step.dependsOnKeys.filter((dependencyKey) => dependencyKey !== key),
        }))
    );
    setErrors((current) => ({ ...current, steps: {} }));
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
    setErrors((current) => ({ ...current, steps: {} })); // error positions no longer match
    changed();
  };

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
      setSteps((current) =>
        current.map((step, index) => (next.steps[index] ? { ...step, expanded: true } : step))
      );
      return false;
    }
    return true;
  };

  // Keys stay stable while editing so moving/removing steps cannot break dependencies.
  // Only here, when building the API payload, are dependency keys converted to positions.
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
        .map((key) => steps.findIndex((item) => item.key === key))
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
    setSteps((current) =>
      current.map((step, index) => (next.steps[index] ? { ...step, expanded: true } : step))
    );
  };

  const markSaved = (savedPlan) => {
    setSteps(toEditorState(savedPlan).steps); // new steps now have real ids
    setDirty(false);
    setSuccess('Plan saved. Assigned developers were updated.');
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
        markSaved(saved);
        onSaved();
      } else {
        const saved = await plansApi.create(projectId, toPayload());
        onCreated(saved);
      }
    } catch (err) {
      setFormError(err.message);
      applyServerErrors(err);
    } finally {
      setSaving(false);
    }
  };

  return {
    title,
    changeTitle,
    description,
    changeDescription,
    steps,
    errors,
    formError,
    success,
    saving,
    dirty,
    confirmDelete,
    setConfirmDelete,
    totalMinutes,
    updateStep,
    toggleDependency,
    toggleDocRef,
    addStep,
    removeStep,
    moveStep,
    save,
  };
}
