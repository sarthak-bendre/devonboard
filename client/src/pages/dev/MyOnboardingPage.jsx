// Developer home: the onboarding plans assigned to me and how far I am.
// (Opening steps, completing and blocking them is added in Phase 8.)
import { useCallback } from 'react';
import { assignmentsApi } from '../../api/assignments.api';
import { useAsync } from '../../hooks/useAsync';
import { PageSpinner } from '../../components/Spinner';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import ProgressBar from '../../components/ProgressBar';

export default function MyOnboardingPage() {
  const loadAssignments = useCallback(() => assignmentsApi.mine(), []);
  const { data: assignments, loading, error, reload } = useAsync(loadAssignments);

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">My onboarding</h1>
      <p className="mt-1 text-sm text-slate-500">Plans your team lead assigned to you.</p>

      <div className="mt-6">
        {loading && <PageSpinner label="Loading your onboarding…" />}

        {error && (
          <Alert
            tone="error"
            title="Could not load your onboarding"
            action={
              <Button variant="secondary" size="sm" onClick={reload}>
                Retry
              </Button>
            }
          >
            {error.message}
          </Alert>
        )}

        {!loading && !error && assignments.length === 0 && (
          <EmptyState title="Nothing assigned yet">
            When your team lead assigns you an onboarding plan, it will show up here.
          </EmptyState>
        )}

        {!loading && !error && assignments.length > 0 && (
          <ul className="space-y-4">
            {assignments.map((assignment) => {
              const current = assignment.steps.find((s) => s._id === assignment.currentStepId);
              const blocked = assignment.steps.filter((s) => s.status === 'blocked').length;
              return (
                <li
                  key={assignment._id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                        {assignment.project.name}
                      </p>
                      <h2 className="font-semibold text-slate-900">{assignment.plan.title}</h2>
                    </div>
                    <span className="text-sm font-medium text-slate-700">
                      {assignment.progress}% complete
                    </span>
                  </div>
                  <div className="mt-3">
                    <ProgressBar
                      value={assignment.progress}
                      label={`${assignment.plan.title} progress`}
                    />
                  </div>
                  <p className="mt-3 text-sm text-slate-600">
                    {assignment.progress === 100
                      ? 'All steps done. Welcome aboard!'
                      : current
                        ? `Next up: ${current.title}`
                        : 'Waiting on a blocked step to be resolved.'}
                    {blocked > 0 && (
                      <span className="ml-2 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        {blocked} blocked
                      </span>
                    )}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
