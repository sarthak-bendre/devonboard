// One onboarding plan for the logged-in developer: progress, then every step in order.
// Completing or blocking a step returns the updated assignment from the API (the server
// recalculates statuses and progress), and the page simply shows that new state.
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { assignmentsApi } from '../../api/assignments.api';
import { useAsync } from '../../hooks/useAsync';
import Alert from '../../components/Alert';
import { ButtonLink } from '../../components/Button';
import LoadState from '../../components/LoadState';
import PageHeader from '../../components/PageHeader';
import ProgressBar from '../../components/ProgressBar';
import StepCard from '../../components/dev/StepCard';
import { formatMinutes } from '../../utils/format';

function Assignment({ assignment, onChange }) {
  // Steps that are open. The current step starts open; after completing a step, the next
  // current step opens automatically.
  const [expanded, setExpanded] = useState(
    () => new Set(assignment.currentStepId ? [String(assignment.currentStepId)] : [])
  );

  const stepsById = new Map(assignment.steps.map((step) => [String(step._id), step]));
  const doneCount = assignment.steps.filter((s) => s.status === 'done').length;
  const minutesLeft = assignment.steps
    .filter((s) => s.status !== 'done')
    .reduce((sum, s) => sum + (s.estimatedMinutes || 0), 0);
  const projectId = assignment.project?._id || assignment.project;
  const askLink = `/dev/ask?project=${projectId}`;

  const toggle = (stepId) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(stepId)) next.delete(stepId);
      else next.add(stepId);
      return next;
    });

  const complete = async (stepId) => {
    const updated = await assignmentsApi.complete(assignment._id, stepId);
    onChange(updated);
    setExpanded((current) => {
      const next = new Set(current);
      next.delete(String(stepId));
      if (updated.currentStepId) next.add(String(updated.currentStepId));
      return next;
    });
  };

  const block = async (stepId, note) => {
    onChange(await assignmentsApi.block(assignment._id, stepId, note));
  };

  return (
    <div className="space-y-6">
      <div>
        <Link to="/dev/onboarding" className="text-sm text-slate-500 hover:text-slate-800">
          ← My onboarding
        </Link>
        <div className="mt-2">
          <PageHeader
            title={assignment.plan.title}
            description={assignment.plan.description}
            actions={
              <ButtonLink to={askLink} variant="secondary">
                Ask the docs
              </ButtonLink>
            }
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-medium text-slate-900">
            {doneCount} of {assignment.steps.length} steps done
          </span>
          <span className="text-slate-500">
            {assignment.progress === 100 ? 'Finished' : `About ${formatMinutes(minutesLeft)} left`}
          </span>
        </div>
        <div className="mt-3">
          <ProgressBar value={assignment.progress} label="Onboarding progress" />
        </div>
      </div>

      {assignment.progress === 100 && (
        <Alert tone="success" title="Onboarding complete 🎉">
          You finished every step of this plan. Welcome to the team!
        </Alert>
      )}
      {assignment.progress < 100 && !assignment.currentStepId && (
        <Alert tone="warning" title="Waiting on a blocker">
          Every step you can work on right now is blocked. Your team lead has been shown your notes
          on their dashboard.
        </Alert>
      )}

      <ol className="space-y-3">
        {assignment.steps.map((step, index) => (
          <StepCard
            key={step._id}
            step={step}
            index={index}
            stepsById={stepsById}
            isCurrent={String(step._id) === String(assignment.currentStepId)}
            expanded={expanded.has(String(step._id))}
            onToggle={() => toggle(String(step._id))}
            onComplete={complete}
            onBlock={block}
            askLink={askLink}
          />
        ))}
      </ol>
    </div>
  );
}

export default function AssignmentPage() {
  const { assignmentId } = useParams();
  const load = useCallback(() => assignmentsApi.get(assignmentId), [assignmentId]);
  const state = useAsync(load);

  return (
    <LoadState {...state} label="Loading your plan…">
      {(assignment) => (
        <Assignment key={assignment._id} assignment={assignment} onChange={state.setData} />
      )}
    </LoadState>
  );
}
