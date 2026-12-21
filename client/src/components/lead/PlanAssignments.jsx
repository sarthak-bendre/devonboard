// Under a saved plan: assign it to project members and follow each developer's progress.
import { useCallback, useState } from 'react';
import { plansApi } from '../../api/plans.api';
import { useAsync } from '../../hooks/useAsync';
import Alert from '../Alert';
import Button from '../Button';
import LoadState from '../LoadState';
import PageHeader from '../PageHeader';
import ProgressBar from '../ProgressBar';
import UnblockButton from './UnblockButton';

function AssignForm({ planId, available, onAssigned }) {
  const [developerId, setDeveloperId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const assign = async (event) => {
    event.preventDefault();
    if (!developerId) return;
    setBusy(true);
    setError(null);
    try {
      await plansApi.assign(planId, developerId);
      setDeveloperId('');
      onAssigned();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (available.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Every project member already has this plan. Share the invite code to add more developers.
      </p>
    );
  }

  return (
    <form onSubmit={assign} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <label htmlFor="assign-developer" className="sr-only">
          Developer
        </label>
        <select
          id="assign-developer"
          value={developerId}
          onChange={(e) => setDeveloperId(e.target.value)}
          className="min-w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Choose a developer…</option>
          {available.map((member) => (
            <option key={member._id} value={member._id}>
              {member.name} ({member.email})
            </option>
          ))}
        </select>
        <Button type="submit" loading={busy} disabled={!developerId}>
          Assign plan
        </Button>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
    </form>
  );
}

export default function PlanAssignments({ plan, members }) {
  const loadAssignments = useCallback(() => plansApi.listAssignments(plan._id), [plan._id]);
  const state = useAsync(loadAssignments);

  return (
    <section className="space-y-4">
      <PageHeader
        as="h2"
        title="Developers on this plan"
        description="Assign the plan to a project member. Their steps unlock as they complete dependencies."
      />
      <LoadState {...state} label="Loading assignments…">
        {(assignments) => {
          const assignedIds = new Set(assignments.map((a) => a.developer._id));
          const available = members.filter((m) => !assignedIds.has(m._id));
          return (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <AssignForm planId={plan._id} available={available} onAssigned={state.reload} />
              </div>

              {assignments.length > 0 && (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {assignments.map((assignment) => {
                    const current = assignment.steps.find(
                      (s) => s._id === assignment.currentStepId
                    );
                    const blocked = assignment.steps.filter((s) => s.status === 'blocked');
                    return (
                      <li key={assignment._id} className="space-y-3 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-medium text-slate-900">
                              {assignment.developer.name}
                            </p>
                            <p className="text-sm text-slate-500">
                              {assignment.progress === 100
                                ? 'Completed'
                                : current
                                  ? `Working on: ${current.title}`
                                  : 'Waiting on a blocked step'}
                            </p>
                          </div>
                          <span className="text-sm font-medium text-slate-700">
                            {assignment.progress}%
                          </span>
                        </div>
                        <ProgressBar
                          value={assignment.progress}
                          label={`${assignment.developer.name} progress`}
                        />
                        {blocked.map((step) => (
                          <div
                            key={step._id}
                            className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-amber-50 p-3 text-sm"
                          >
                            <div>
                              <p className="font-medium text-amber-900">Blocked: {step.title}</p>
                              <p className="text-amber-800">“{step.blockerNote}”</p>
                            </div>
                            <UnblockButton
                              assignmentId={assignment._id}
                              stepId={step._id}
                              onDone={state.reload}
                            />
                          </div>
                        ))}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        }}
      </LoadState>
    </section>
  );
}
