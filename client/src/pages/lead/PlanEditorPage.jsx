// Create or edit an onboarding plan: title, description and an ordered list of steps.
// Layout and wiring only: state and saving live in hooks/usePlanEditor.js, each step's form
// in components/lead/StepEditorCard.jsx. Saved plans also show who they are assigned to.
import { useCallback, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router';
import { plansApi } from '../../api/plans.api';
import { docsApi } from '../../api/docs.api';
import { useAsync } from '../../hooks/useAsync';
import { usePlanEditor } from '../../hooks/usePlanEditor';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import ConfirmDialog from '../../components/ConfirmDialog';
import LoadState from '../../components/LoadState';
import PlanAssignments from '../../components/lead/PlanAssignments';
import StepEditorCard from '../../components/lead/StepEditorCard';
import { formatMinutes } from '../../utils/format';

function PlanEditor({ projectId, plan, docs, onCreated, onSaved }) {
  const navigate = useNavigate();
  const editor = usePlanEditor({ plan, projectId, onCreated, onSaved });

  return (
    <form onSubmit={editor.save} noValidate className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to=".." relative="path" className="text-sm text-slate-500 hover:text-slate-800">
          ← Plans
        </Link>
        <div className="flex gap-2">
          {plan && (
            <Button variant="ghost" onClick={() => editor.setConfirmDelete(true)}>
              Delete plan
            </Button>
          )}
          <Button type="submit" loading={editor.saving} disabled={plan && !editor.dirty}>
            {plan ? 'Save plan' : 'Create plan'}
          </Button>
        </div>
      </div>

      {editor.formError && <Alert tone="error">{editor.formError}</Alert>}
      {editor.success && <Alert tone="success">{editor.success}</Alert>}

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <label htmlFor="plan-title" className="mb-1.5 block text-sm font-medium text-slate-700">
            Plan title
          </label>
          <input
            id="plan-title"
            value={editor.title}
            onChange={(event) => editor.changeTitle(event.target.value)}
            placeholder="Backend onboarding"
            aria-invalid={editor.errors.title ? 'true' : 'false'}
            className={`block w-full rounded-lg border px-3 py-2 text-sm ${editor.errors.title ? 'border-rose-400' : 'border-slate-300'}`}
          />
          {editor.errors.title && (
            <p className="mt-1.5 text-sm text-rose-600">{editor.errors.title}</p>
          )}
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
            value={editor.description}
            onChange={(event) => editor.changeDescription(event.target.value)}
            placeholder="Everything a new backend developer needs in the first week."
            className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Steps ({editor.steps.length})</h2>
          <span className="text-sm text-slate-500">
            Total about {formatMinutes(editor.totalMinutes)}
          </span>
        </div>

        <ol className="mt-4 space-y-3">
          {editor.steps.map((step, index) => (
            <StepEditorCard
              key={step.key}
              step={step}
              index={index}
              steps={editor.steps}
              docs={docs}
              errors={editor.errors.steps}
              onUpdate={editor.updateStep}
              onToggleDependency={editor.toggleDependency}
              onToggleDocRef={editor.toggleDocRef}
              onMove={editor.moveStep}
              onRemove={editor.removeStep}
            />
          ))}
        </ol>

        <Button variant="secondary" className="mt-4 w-full" onClick={editor.addStep}>
          + Add step
        </Button>
      </section>

      {plan && (
        <ConfirmDialog
          open={editor.confirmDelete}
          onClose={() => editor.setConfirmDelete(false)}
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
  const navigate = useNavigate();

  return (
    <LoadState {...state} label="Loading plan…">
      {({ plan, docs }) => (
        <div className="space-y-10">
          <PlanEditor
            key={planId || 'new'}
            projectId={project._id}
            plan={plan}
            docs={docs}
            onCreated={(saved) => navigate(`../${saved._id}`, { replace: true, relative: 'path' })}
            onSaved={() => setAssignmentsVersion((version) => version + 1)}
          />
          {plan && (
            <PlanAssignments key={assignmentsVersion} plan={plan} members={project.members} />
          )}
        </div>
      )}
    </LoadState>
  );
}
