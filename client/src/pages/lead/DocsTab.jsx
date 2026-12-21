// The project's docs, plus a search box to check what developers will find.
import { useCallback, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { docsApi } from '../../api/docs.api';
import { useAsync } from '../../hooks/useAsync';
import Alert from '../../components/Alert';
import Button, { ButtonLink } from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import LoadState from '../../components/LoadState';
import PageHeader from '../../components/PageHeader';
import { formatRelative } from '../../utils/format';

function DocSearch({ projectId }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState({ status: 'idle', results: [], error: null });

  const run = async (event) => {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setSearch({ status: 'loading', results: [], error: null });
    try {
      const results = await docsApi.search(projectId, query.trim());
      setSearch({ status: 'done', results, error: null });
    } catch (err) {
      setSearch({ status: 'error', results: [], error: err.message });
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <form onSubmit={run} role="search" className="flex gap-2">
        <label htmlFor="doc-search" className="sr-only">
          Search docs
        </label>
        <input
          id="doc-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search sections, e.g. “run backend”"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <Button
          type="submit"
          variant="secondary"
          loading={search.status === 'loading'}
          disabled={query.trim().length < 2}
        >
          Search
        </Button>
      </form>

      {search.status === 'error' && (
        <Alert tone="error" className="mt-4">
          {search.error}
        </Alert>
      )}
      {search.status === 'done' && search.results.length === 0 && (
        <p className="mt-4 text-sm text-slate-500">No sections match “{query}”.</p>
      )}
      {search.results.length > 0 && (
        <ol className="mt-4 space-y-3">
          {search.results.map((result) => (
            <li key={result.sectionId} className="rounded-lg bg-slate-50 p-3">
              <p className="text-sm font-medium text-slate-900">
                {result.docTitle} <span className="text-slate-400">›</span> {result.heading}
              </p>
              <p className="mt-1 line-clamp-2 text-sm text-slate-600">{result.snippet}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function DocsTab() {
  const { project } = useOutletContext();
  const loadDocs = useCallback(() => docsApi.listForProject(project._id), [project._id]);
  const state = useAsync(loadDocs);
  const newDoc = <ButtonLink to="new">New doc</ButtonLink>;

  return (
    <div className="space-y-6">
      <PageHeader
        as="h2"
        title="Docs"
        description="Markdown docs are split into sections by heading. Search and “Ask the docs” use these sections."
        actions={newDoc}
      />

      <LoadState {...state} label="Loading docs…">
        {(docs) =>
          docs.length === 0 ? (
            <EmptyState title="No docs yet" action={newDoc}>
              Start with a setup guide: how to install, configure and run the project.
            </EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {docs.map((doc) => (
                  <li key={doc._id}>
                    <Link
                      to={doc._id}
                      className="flex items-center justify-between px-5 py-4 hover:bg-slate-50"
                    >
                      <span className="font-medium text-slate-900">{doc.title}</span>
                      <span className="text-sm text-slate-500">
                        Updated {formatRelative(doc.updatedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <DocSearch projectId={project._id} />
            </>
          )
        }
      </LoadState>
    </div>
  );
}
