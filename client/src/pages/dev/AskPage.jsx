// "Ask the docs": a developer asks a question about one of their projects.
// The API searches the project's docs and, if AI is configured, answers from those
// sections only, citing them as [1], [2]... If AI is off or fails, the API returns the
// matching sections themselves, and this page shows them instead of an answer.
// Questions and answers are kept only while the page is open (the API logs them for the lead).
import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { aiApi } from '../../api/ai.api';
import { projectsApi } from '../../api/projects.api';
import { useAsync } from '../../hooks/useAsync';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import LoadState from '../../components/LoadState';
import MarkdownView from '../../components/MarkdownView';
import PageHeader from '../../components/PageHeader';

const QUESTION_MIN = 3;
const QUESTION_MAX = 500;

const FALLBACK_TEXT = {
  ai_not_configured:
    'The AI assistant is not set up on this server, so here are the most relevant sections of the docs.',
  ai_unavailable:
    'The AI assistant could not answer right now, so here are the most relevant sections of the docs.',
};

function Sources({ sources, showBodies }) {
  return (
    <ol className="space-y-2">
      {sources.map((source) => (
        <li key={source.sectionId} className="rounded-lg border border-slate-200 bg-white">
          {showBodies ? (
            <div className="p-4">
              <SourceTitle source={source} />
              <MarkdownView className="mt-2">{source.body}</MarkdownView>
            </div>
          ) : (
            <details className="group p-3">
              <summary className="cursor-pointer list-none">
                <SourceTitle source={source} />
              </summary>
              <MarkdownView className="mt-2">{source.body}</MarkdownView>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}

function SourceTitle({ source }) {
  return (
    <span className="flex flex-wrap items-baseline gap-2 text-sm">
      <span className="font-mono text-xs font-semibold text-indigo-700">[{source.ref}]</span>
      <span className="font-medium text-slate-900">{source.heading}</span>
      <span className="text-slate-500">in</span>
      <Link to={`/dev/docs/${source.docId}`} className="text-indigo-600 hover:underline">
        {source.docTitle}
      </Link>
    </span>
  );
}

function AnswerCard({ result }) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <p className="font-medium text-slate-900">{result.question}</p>

      {result.aiUsed ? (
        <>
          {result.citations.length === 0 && (
            // The server found no valid [n] citation: the answer may not come from the docs
            // (general knowledge, or a doc with injected instructions). Say so clearly.
            <Alert tone="warning" title="This answer does not cite your docs">
              It may not be based on your team’s documentation. Don’t run commands from it without
              checking the sources below or asking your team lead.
            </Alert>
          )}
          <MarkdownView>{result.answer}</MarkdownView>
          <p className="text-xs text-slate-500">
            AI-generated from your team’s docs. Check the sources below before running commands.
          </p>
          <p className="pt-2 text-sm font-medium text-slate-700">Sources</p>
          <Sources sources={result.sources} showBodies={false} />
        </>
      ) : result.fallbackReason === 'no_matching_docs' ? (
        <Alert tone="warning" title="No matching docs found">
          The docs don’t seem to cover this. Try other words, or ask your team lead. Your question
          is shown to them so they can improve the docs.
        </Alert>
      ) : (
        <>
          <Alert tone="info">{FALLBACK_TEXT[result.fallbackReason]}</Alert>
          <Sources sources={result.sources} showBodies />
        </>
      )}
    </div>
  );
}

function AskForm({ projectId, onAnswer }) {
  const [question, setQuestion] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < QUESTION_MIN) {
      setError(`Ask a question of at least ${QUESTION_MIN} characters`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onAnswer(await aiApi.ask(projectId, trimmed));
      setQuestion('');
    } catch (err) {
      setError(err.message); // includes the rate-limit message (429)
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <label htmlFor="question" className="sr-only">
        Your question
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="question"
          value={question}
          maxLength={QUESTION_MAX}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="How do I run the backend locally?"
          aria-invalid={error ? 'true' : 'false'}
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <Button type="submit" loading={busy} className="shrink-0">
          {busy ? 'Searching…' : 'Ask'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-600">
          {error}
        </p>
      )}
    </form>
  );
}

function Ask({ projects }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('project');
  const projectId = projects.some((p) => p._id === requested) ? requested : projects[0]._id;
  const [results, setResults] = useState([]); // newest first

  return (
    <div className="space-y-6">
      {projects.length > 1 && (
        <div>
          <label htmlFor="project" className="mb-1.5 block text-sm font-medium text-slate-700">
            Project
          </label>
          <select
            id="project"
            value={projectId}
            onChange={(e) => setSearchParams({ project: e.target.value }, { replace: true })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {projects.map((project) => (
              <option key={project._id} value={project._id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <AskForm
        projectId={projectId}
        onAnswer={(result) =>
          setResults((current) => [{ ...result, projectId, id: crypto.randomUUID() }, ...current])
        }
      />

      <div aria-live="polite" className="space-y-4">
        {results
          .filter((result) => result.projectId === projectId)
          .map((result) => (
            <AnswerCard key={result.id} result={result} />
          ))}
      </div>
    </div>
  );
}

export default function AskPage() {
  const load = useCallback(() => projectsApi.list(), []);
  const state = useAsync(load);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ask the docs"
        description="Answers come only from your project’s documentation, with the sections they used."
      />
      <LoadState {...state} label="Loading your projects…">
        {(projects) =>
          projects.length === 0 ? (
            <EmptyState title="You are not in a project yet">
              Your account is not a member of any project, so there are no docs to ask about.
            </EmptyState>
          ) : (
            <Ask projects={projects} />
          )
        }
      </LoadState>
    </div>
  );
}
