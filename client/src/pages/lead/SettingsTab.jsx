// Project settings: edit details, share/regenerate the invite code, see members, delete.
import { useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router';
import { projectsApi } from '../../api/projects.api';
import Alert from '../../components/Alert';
import Button from '../../components/Button';
import ConfirmDialog from '../../components/ConfirmDialog';
import CopyButton from '../../components/CopyButton';
import PageHeader from '../../components/PageHeader';
import ProjectForm from '../../components/lead/ProjectForm';

function Card({ title, description, children, tone }) {
  return (
    <section
      className={`rounded-xl border bg-white p-6 ${tone === 'danger' ? 'border-rose-200' : 'border-slate-200'}`}
    >
      <PageHeader as="h2" title={title} description={description} />
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function SettingsTab() {
  const { project, reloadProject } = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'regenerate' | 'delete' | null

  const inviteLink = `${window.location.origin}/register?invite=${project.inviteCode}`;

  const saveDetails = async (values) => {
    await projectsApi.update(project._id, values);
    setSaved(true);
    reloadProject();
  };

  return (
    <div className="space-y-6">
      {location.state?.created && (
        <Alert tone="success" title="Project created">
          Share the invite code below with your developers, then add docs and an onboarding plan.
        </Alert>
      )}

      <Card
        title="Invite developers"
        description="Developers who register with this code join the project automatically."
      >
        <div className="flex flex-wrap items-center gap-3">
          <code className="rounded-lg bg-slate-100 px-4 py-2 font-mono text-lg tracking-wider text-slate-900">
            {project.inviteCode}
          </code>
          <CopyButton text={project.inviteCode} label="Copy code" />
          <CopyButton text={inviteLink} label="Copy invite link" />
          <Button variant="ghost" size="sm" onClick={() => setConfirm('regenerate')}>
            Regenerate code
          </Button>
        </div>
      </Card>

      <Card
        title={`Members (${project.members.length})`}
        description="Developers who joined with the invite code."
      >
        {project.members.length === 0 ? (
          <p className="text-sm text-slate-500">No developers have joined yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {project.members.map((member) => (
              <li key={member._id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium text-slate-800">{member.name}</span>
                <span className="text-slate-500">{member.email}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Project details">
        {saved && (
          <Alert tone="success" className="mb-4">
            Changes saved.
          </Alert>
        )}
        <ProjectForm
          key={project.updatedAt} // reset the form to the saved values after a save
          project={project}
          onSubmit={saveDetails}
          submitLabel="Save changes"
        />
      </Card>

      <Card
        title="Delete project"
        tone="danger"
        description="Removes the project with all its docs, plans and developers' progress."
      >
        <Button variant="danger" onClick={() => setConfirm('delete')}>
          Delete project
        </Button>
      </Card>

      <ConfirmDialog
        open={confirm === 'regenerate'}
        onClose={() => setConfirm(null)}
        title="Regenerate invite code?"
        confirmLabel="Regenerate"
        tone="primary"
        onConfirm={async () => {
          await projectsApi.regenerateInvite(project._id);
          reloadProject();
        }}
      >
        <p>
          The current code <strong>{project.inviteCode}</strong> will stop working immediately.
          Developers who already joined are not affected.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        title={`Delete "${project.name}"?`}
        confirmLabel="Delete project"
        onConfirm={async () => {
          await projectsApi.remove(project._id);
          navigate('/lead/projects', { replace: true });
        }}
      >
        <p>This permanently deletes the project, its docs, plans and all onboarding progress.</p>
      </ConfirmDialog>
    </div>
  );
}
