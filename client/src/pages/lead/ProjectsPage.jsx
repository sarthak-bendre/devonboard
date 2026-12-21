// Lead home: the projects this lead owns. (Creating projects is added in Phase 7.)
import { useCallback } from 'react';
import { projectsApi } from '../../api/projects.api';
import { useAsync } from '../../hooks/useAsync';
import { PageSpinner } from '../../components/Spinner';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';

export default function ProjectsPage() {
  const loadProjects = useCallback(() => projectsApi.list(), []);
  const { data: projects, loading, error, reload } = useAsync(loadProjects);

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
      <p className="mt-1 text-sm text-slate-500">Projects you lead and their invite codes.</p>

      <div className="mt-6">
        {loading && <PageSpinner label="Loading projects…" />}

        {error && (
          <Alert
            tone="error"
            title="Could not load projects"
            action={
              <Button variant="secondary" size="sm" onClick={reload}>
                Retry
              </Button>
            }
          >
            {error.message}
          </Alert>
        )}

        {!loading && !error && projects.length === 0 && (
          <EmptyState title="No projects yet">
            Projects you create will appear here, each with an invite code for your developers.
          </EmptyState>
        )}

        {!loading && !error && projects.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <li key={project._id} className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-semibold text-slate-900">{project.name}</h2>
                {project.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{project.description}</p>
                )}
                {project.techStack.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {project.techStack.map((tech) => (
                      <li
                        key={tech}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
                      >
                        {tech}
                      </li>
                    ))}
                  </ul>
                )}
                <dl className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                  <div>
                    <dt className="sr-only">Members</dt>
                    <dd className="text-slate-500">
                      {project.members.length} developer{project.members.length === 1 ? '' : 's'}
                    </dd>
                  </div>
                  <div>
                    <dt className="sr-only">Invite code</dt>
                    <dd className="font-mono text-slate-700">{project.inviteCode}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
