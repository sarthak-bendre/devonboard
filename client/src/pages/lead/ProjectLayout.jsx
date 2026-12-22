// Wrapper for every page of one project: loads the project once, shows its name and the
// tabs, and passes { project, reloadProject } to the tab pages via <Outlet context>.
import { Suspense, useCallback } from 'react';
import { Link, NavLink, Outlet, useParams } from 'react-router';
import { projectsApi } from '../../api/projects.api';
import { useAsync } from '../../hooks/useAsync';
import LoadState from '../../components/LoadState';
import { PageSpinner } from '../../components/Spinner';

const TABS = [
  { to: '', label: 'Dashboard', end: true },
  { to: 'docs', label: 'Docs' },
  { to: 'plans', label: 'Plans' },
  { to: 'settings', label: 'Settings & invite' },
];

const tabClass = ({ isActive }) =>
  `-mb-px border-b-2 px-1 pb-3 text-sm font-medium whitespace-nowrap transition-colors ${
    isActive
      ? 'border-indigo-600 text-indigo-700'
      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
  }`;

export default function ProjectLayout() {
  const { projectId } = useParams();
  const loadProject = useCallback(() => projectsApi.get(projectId), [projectId]);
  const state = useAsync(loadProject);

  return (
    <LoadState {...state} label="Loading project…">
      {(project) => (
        <div>
          <Link to="/lead/projects" className="text-sm text-slate-500 hover:text-slate-800">
            ← All projects
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
            {project.name}
          </h1>
          {project.techStack.length > 0 && (
            <p className="mt-1 text-sm text-slate-500">{project.techStack.join(' · ')}</p>
          )}

          <nav aria-label="Project sections" className="mt-6 border-b border-slate-200">
            <div className="flex gap-6 overflow-x-auto">
              {TABS.map((tab) => (
                <NavLink key={tab.label} to={tab.to} end={tab.end} className={tabClass}>
                  {tab.label}
                </NavLink>
              ))}
            </div>
          </nav>

          <div className="mt-6">
            <Suspense fallback={<PageSpinner label="Loading…" />}>
              <Outlet context={{ project, reloadProject: state.reload }} />
            </Suspense>
          </div>
        </div>
      )}
    </LoadState>
  );
}
