// Developer home: the onboarding plans assigned to me and how far I am.
// Each card opens the plan's steps (AssignmentPage).
import { useCallback } from 'react';
import { Link } from 'react-router';
import { assignmentsApi } from '../../api/assignments.api';
import { useAsync } from '../../hooks/useAsync';
import EmptyState from '../../components/EmptyState';
import LoadState from '../../components/LoadState';
import PageHeader from '../../components/PageHeader';
import ProgressBar from '../../components/ProgressBar';

export default function MyOnboardingPage() {
  const loadAssignments = useCallback(() => assignmentsApi.mine(), []);
  const state = useAsync(loadAssignments);

  return (
    <section className="space-y-6">
      <PageHeader title="My onboarding" description="Plans your team lead assigned to you." />

      <LoadState {...state} label="Loading your onboarding…">
        {(assignments) =>
          assignments.length === 0 ? (
            <EmptyState title="Nothing assigned yet">
              When your team lead assigns you an onboarding plan, it will show up here.
            </EmptyState>
          ) : (
            <ul className="space-y-4">
              {assignments.map((assignment) => {
                const current = assignment.steps.find((s) => s._id === assignment.currentStepId);
                const blocked = assignment.steps.filter((s) => s.status === 'blocked').length;
                return (
                  <li key={assignment._id}>
                    <Link
                      to={`/dev/assignments/${assignment._id}`}
                      className="block rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-indigo-300"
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
                    </Link>
                  </li>
                );
              })}
            </ul>
          )
        }
      </LoadState>
    </section>
  );
}
