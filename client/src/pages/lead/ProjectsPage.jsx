// Lead home: projects this lead owns, and creating a new one.
import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { projectsApi } from '../../api/projects.api';
import { useAsync } from '../../hooks/useAsync';
import LoadState from '../../components/LoadState';
import Button from '../../components/Button';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import PageHeader from '../../components/PageHeader';
import ProjectForm from '../../components/lead/ProjectForm';

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const loadProjects = useCallback(() => projectsApi.list(), []);
  const state = useAsync(loadProjects);

  const createProject = async (values) => {
    const project = await projectsApi.create(values);
    navigate(`/lead/projects/${project._id}/settings`, { state: { created: true } });
  };

  const newButton = <Button onClick={() => setCreating(true)}>New project</Button>;

  return (
    <section>
      <PageHeader
        title="Projects"
        description="Each project has its own docs, onboarding plans and invite code."
        actions={newButton}
      />

      <div className="mt-6">
        <LoadState {...state} label="Loading projects…">
          {(projects) =>
            projects.length === 0 ? (
              <EmptyState title="No projects yet" action={newButton}>
                Create a project, then share its invite code so developers can join.
              </EmptyState>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.map((project) => (
                  <li key={project._id}>
                    <Link
                      to={`/lead/projects/${project._id}`}
                      className="block h-full rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
                    >
                      <h2 className="font-semibold text-slate-900">{project.name}</h2>
                      {project.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                          {project.description}
                        </p>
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
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                        <span className="text-slate-500">
                          {project.members.length} developer
                          {project.members.length === 1 ? '' : 's'}
                        </span>
                        <span className="font-mono text-slate-700">{project.inviteCode}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          }
        </LoadState>
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="New project">
        <ProjectForm
          onSubmit={createProject}
          submitLabel="Create project"
          onCancel={() => setCreating(false)}
        />
      </Modal>
    </section>
  );
}
