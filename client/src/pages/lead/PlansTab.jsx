// The project's onboarding plans.
import { useCallback } from 'react';
import { Link, useOutletContext } from 'react-router';
import { plansApi } from '../../api/plans.api';
import { useAsync } from '../../hooks/useAsync';
import { ButtonLink } from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import LoadState from '../../components/LoadState';
import PageHeader from '../../components/PageHeader';
import { formatMinutes } from '../../utils/format';

export default function PlansTab() {
  const { project } = useOutletContext();
  const loadPlans = useCallback(() => plansApi.listForProject(project._id), [project._id]);
  const state = useAsync(loadPlans);
  const newPlan = <ButtonLink to="new">New plan</ButtonLink>;

  return (
    <div className="space-y-6">
      <PageHeader
        as="h2"
        title="Onboarding plans"
        description="Ordered checklists with dependencies. Assign a plan to each new developer."
        actions={newPlan}
      />
      <LoadState {...state} label="Loading plans…">
        {(plans) =>
          plans.length === 0 ? (
            <EmptyState title="No plans yet" action={newPlan}>
              A plan is a list of steps: setup, reading and tasks, each unlocking the next.
            </EmptyState>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {plans.map((plan) => {
                const minutes = plan.steps.reduce((sum, s) => sum + (s.estimatedMinutes || 0), 0);
                return (
                  <li key={plan._id}>
                    <Link
                      to={plan._id}
                      className="block h-full rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
                    >
                      <h3 className="font-semibold text-slate-900">{plan.title}</h3>
                      {plan.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                          {plan.description}
                        </p>
                      )}
                      <p className="mt-3 text-sm text-slate-600">
                        {plan.steps.length} steps · about {formatMinutes(minutes)}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )
        }
      </LoadState>
    </div>
  );
}
