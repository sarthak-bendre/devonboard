// Write or edit a markdown doc with a live preview.
// Route: /lead/projects/:projectId/docs/new  and  /lead/projects/:projectId/docs/:docId
import { useCallback, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { docsApi } from '../../api/docs.api';
import { useAsync } from '../../hooks/useAsync';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import ConfirmDialog from '../../components/ConfirmDialog';
import FormField from '../../components/FormField';
import LoadState from '../../components/LoadState';
import MarkdownView from '../../components/MarkdownView';
import { applyServerFieldErrors } from '../../utils/forms';

const schema = z.object({
  title: z.string().trim().min(2, { error: 'Title must be at least 2 characters' }).max(150),
  content: z
    .string()
    .trim()
    .min(1, { error: 'Write some content' })
    .max(100000, { error: 'Content must be 100,000 characters or fewer' }),
});

const STARTER = `## Install
Describe the tools to install.

## Run locally
\`\`\`bash
npm install
npm run dev
\`\`\`
`;

function DocForm({ projectId, doc }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState(null); // { tone, text }
  const [view, setView] = useState('write'); // small screens: write | preview
  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: doc?.title ?? '', content: doc?.content ?? STARTER },
  });
  const content = useWatch({ control, name: 'content' });

  const save = async (values) => {
    setStatus(null);
    try {
      if (doc) {
        const result = await docsApi.update(doc._id, values);
        reset(values); // the saved values become the new "clean" state
        setStatus({ tone: 'success', text: `Saved. Split into ${result.sectionCount} sections.` });
      } else {
        const result = await docsApi.create(projectId, values);
        // From .../docs/new, ".." is .../docs → .../docs/<new id>
        navigate(`../${result.doc._id}`, { replace: true, relative: 'path' });
      }
    } catch (err) {
      if (!applyServerFieldErrors(err, setError, ['title', 'content'])) {
        setStatus({ tone: 'error', text: err.message });
      }
    }
  };

  const toggleClass = (name) =>
    `rounded-md px-3 py-1 text-sm font-medium ${view === name ? 'bg-white shadow-xs' : 'text-slate-500'}`;

  return (
    <form onSubmit={handleSubmit(save)} noValidate className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to=".." relative="path" className="text-sm text-slate-500 hover:text-slate-800">
          ← Docs
        </Link>
        <div className="flex gap-2">
          {doc && (
            <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          )}
          <Button type="submit" loading={isSubmitting} disabled={doc && !isDirty}>
            {doc ? 'Save changes' : 'Create doc'}
          </Button>
        </div>
      </div>

      {status && <Alert tone={status.tone}>{status.text}</Alert>}

      <FormField
        label="Title"
        placeholder="Setup guide"
        {...register('title')}
        error={errors.title}
      />

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">Content (Markdown)</span>
          <div className="flex rounded-lg bg-slate-100 p-1 lg:hidden" role="group">
            <button type="button" className={toggleClass('write')} onClick={() => setView('write')}>
              Write
            </button>
            <button
              type="button"
              className={toggleClass('preview')}
              onClick={() => setView('preview')}
            >
              Preview
            </button>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className={view === 'write' ? '' : 'hidden lg:block'}>
            <textarea
              aria-label="Content (Markdown)"
              aria-invalid={errors.content ? 'true' : 'false'}
              rows={24}
              spellCheck="false"
              className="block h-full min-h-[28rem] w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-sm"
              {...register('content')}
            />
            {errors.content && (
              <p className="mt-1.5 text-sm text-rose-600">{errors.content.message}</p>
            )}
            <p className="mt-1.5 text-xs text-slate-500">
              Use headings (##) to split the doc into sections developers can search.
            </p>
          </div>
          <div
            className={`min-h-[28rem] overflow-auto rounded-lg border border-slate-200 bg-white p-5 ${view === 'preview' ? '' : 'hidden lg:block'}`}
            aria-label="Preview"
          >
            {content?.trim() ? (
              <MarkdownView>{content}</MarkdownView>
            ) : (
              <p className="text-sm text-slate-400">Nothing to preview yet.</p>
            )}
          </div>
        </div>
      </div>

      {doc && (
        <ConfirmDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          title={`Delete "${doc.title}"?`}
          confirmLabel="Delete doc"
          onConfirm={async () => {
            await docsApi.remove(doc._id);
            navigate('..', { replace: true, relative: 'path' });
          }}
        >
          <p>Developers will no longer find its sections in search or “Ask the docs”.</p>
        </ConfirmDialog>
      )}
    </form>
  );
}

function ExistingDoc({ projectId, docId }) {
  const loadDoc = useCallback(() => docsApi.get(docId), [docId]);
  const state = useAsync(loadDoc);
  return (
    <LoadState {...state} label="Loading doc…">
      {({ doc }) => <DocForm projectId={projectId} doc={doc} />}
    </LoadState>
  );
}

export default function DocEditorPage() {
  const { project } = useOutletContext();
  const { docId } = useParams();
  // key: switching between docs gives a fresh form instead of mixing old values in.
  return docId ? (
    <ExistingDoc key={docId} projectId={project._id} docId={docId} />
  ) : (
    <DocForm key="new" projectId={project._id} />
  );
}
