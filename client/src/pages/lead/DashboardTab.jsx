// Project dashboard for the lead: one request to /analytics/projects/:id returns
// summary numbers, every developer's progress and blockers, the steps that block people
// most often (bottlenecks) and the latest "Ask the docs" questions.
import { useCallback } from 'react';
import { useOutletContext } from 'react-router';
import { analyticsApi } from '../../api/analytics.api';
import { useAsync } from '../../hooks/useAsync';
import { ButtonLink } from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import LoadState from '../../components/LoadState';
import PageHeader from '../../components/PageHeader';
import ProgressBar from '../../components/ProgressBar';
import UnblockButton from '../../components/lead/UnblockButton';
import { formatHours, formatRelative } from '../../utils/format';

const FALLBACK_LABEL = {
  no_matching_docs: 'No matching docs',
  ai_not_configured: 'AI off: showed sections',
  ai_unavailable: 'AI failed: showed sections',
};

function StatCard({ label, value, hint, tone = 'default' }) {
  const valueColor = tone === 'warning' && value > 0 ? 'text-amber-700' : 'text-slate-900';
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${valueColor}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function Developers({ developers, onChanged }) {
  return (
    <section className="space-y-3">
      <PageHeader as="h2" title="Developers" description="Furthest behind first." />
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {developers.map((dev) => (
          <li key={dev.assignmentId} className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium text-slate-900">{dev.name}</p>
                <p className="text-sm text-slate-500">
                  {dev.planTitle} ·{' '}
                  {dev.completedAt
                    ? `completed in ${formatHours(dev.completionHours)}`
                    : dev.currentStep
                      ? `working on “${dev.currentStep}”`
                      : 'waiting on a blocked step'}
                </p>
              </div>
              <span className="text-sm font-medium text-slate-700">{dev.progress}%</span>
            </div>
            <ProgressBar value={dev.progress} label={`${dev.name} progress`} />
            {dev.blockedSteps.map((step) => (
              <div
                key={String(step.stepId)}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-amber-50 p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-amber-900">
                    Blocked on “{step.title}” · {formatRelative(step.blockedAt)}
                  </p>
                  <p className="text-amber-800">“{step.note}”</p>
                </div>
                <UnblockButton
                  assignmentId={dev.assignmentId}
                  stepId={step.stepId}
                  onDone={onChanged}
                />
              </div>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Bottlenecks({ bottlenecks }) {
  return (
    <section className="space-y-3">
      <PageHeader
        as="h2"
        title="Bottlenecks"
        description="Steps developers are blocked on right now. Improve their instructions or docs."
      />
      {bottlenecks.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          Nobody is blocked right now.
        </p>
      ) : (
        <ul className="space-y-3">
          {bottlenecks.map((item) => (
            <li
              key={String(item.stepId)}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-medium text-slate-900">{item.title}</p>
                <span className="shrink-0 text-sm font-medium text-amber-700">
                  {item.blockedCount} blocked
                </span>
              </div>
              <p className="text-xs text-slate-500">{item.planTitle}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {item.notes.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentQuestions({ questions }) {
  return (
    <section className="space-y-3">
      <PageHeader
        as="h2"
        title="Recent questions"
        description="What developers asked the docs. Unanswered ones show gaps in your docs."
      />
      {questions.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
          No questions yet.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {questions.map((q) => (
            <li key={q._id} className="p-4 text-sm">
              <p className="text-slate-900">{q.question}</p>
              <p className="mt-1 text-xs text-slate-500">
                {q.user?.name || 'Deleted user'} · {formatRelative(q.createdAt)} ·{' '}
                {q.aiUsed ? (
                  <span className="text-emerald-700">AI answered</span>
                ) : (
                  <span className="text-amber-700">
                    {FALLBACK_LABEL[q.fallbackReason] || 'Not answered by AI'}
                  </span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function DashboardTab() {
  const { project } = useOutletContext();
  const load = useCallback(() => analyticsApi.project(project._id), [project._id]);
  const state = useAsync(load);

  return (
    <LoadState {...state} label="Loading dashboard…">
      {({ summary, developers, bottlenecks, recentQuestions }) =>
        developers.length === 0 ? (
          <EmptyState
            title="No developers on a plan yet"
            action={<ButtonLink to="plans">Go to plans</ButtonLink>}
          >
            Create a plan, share the invite code from Settings, then assign the plan to the
            developers who joined.
          </EmptyState>
        ) : (
          <div className="space-y-10">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Developers assigned"
                value={summary.developersAssigned}
                hint={`${summary.completed} completed`}
              />
              <StatCard label="Average progress" value={`${summary.averageProgress}%`} />
              <StatCard
                label="Average time to complete"
                value={
                  summary.averageCompletionHours === null
                    ? '—'
                    : formatHours(summary.averageCompletionHours)
                }
                hint="From assignment to last step"
              />
              <StatCard label="Open blockers" value={summary.openBlockers} tone="warning" />
            </div>

            <div className="grid gap-10 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <Developers developers={developers} onChanged={state.reload} />
              </div>
              <div className="space-y-10">
                <Bottlenecks bottlenecks={bottlenecks} />
                <RecentQuestions questions={recentQuestions} />
              </div>
            </div>
          </div>
        )
      }
    </LoadState>
  );
}
