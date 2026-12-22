// Read-only view of one project doc, for developers (opened from a step or an AI source).
// The API only returns it if the developer is a member of the doc's project.
import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import { docsApi } from '../../api/docs.api';
import { useAsync } from '../../hooks/useAsync';
import Button from '../../components/Button';
import LoadState from '../../components/LoadState';
import MarkdownView from '../../components/MarkdownView';
import { formatDate } from '../../utils/format';

export default function DocReaderPage() {
  const { docId } = useParams();
  const navigate = useNavigate();
  const load = useCallback(() => docsApi.get(docId), [docId]);
  const state = useAsync(load);

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
        ← Back
      </Button>
      <LoadState {...state} label="Loading doc…">
        {({ doc }) => (
          <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{doc.title}</h1>
            <p className="mt-1 text-xs text-slate-500">Updated {formatDate(doc.updatedAt)}</p>
            <MarkdownView className="mt-6">{doc.content}</MarkdownView>
          </article>
        )}
      </LoadState>
    </div>
  );
}
