import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { Project, ProjectIn, ProjectStatus } from '@researchflow/shared';
import { Badge, RoleBadge } from '../../components/ui/Badge.js';
import { Button } from '../../components/ui/Button.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { StateView } from '../../components/ui/StateView.js';
import { useToast } from '../../components/ui/Toast.js';
import { ApiError } from '../../lib/api-client.js';
import { ProjectCreateForm } from './ProjectForm.js';
import { useCreateProject, useProjects } from './useProjects.js';

function CreateProjectDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (project: Project) => void;
}) {
  const create = useCreateProject();
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !create.isPending) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [create.isPending, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rf-create-project-title"
        className="w-full max-w-xl rounded-xl border border-paper-200 bg-white p-6 shadow-xl"
      >
        <h2 id="rf-create-project-title" className="mb-5 text-lg font-semibold text-ink-900">
          Create a research project
        </h2>
        <ProjectCreateForm
          pending={create.isPending}
          error={error}
          onCancel={onClose}
          onSubmit={(input: ProjectIn) => {
            void (async () => {
              setError(null);
              try {
                const project = await create.mutateAsync(input);
                onCreated(project);
              } catch (err) {
                setError(err instanceof ApiError ? err : null);
              }
            })();
          }}
        />
      </div>
    </div>
  );
}

/** SCR-003: project cards, search, status filter and create dialog (FR-010, 011). */
export function ProjectsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const { showToast } = useToast();
  const projects = useProjects({ q: search, status, pageSize: 100 });

  const state = projects.isPending
    ? 'loading'
    : projects.isError
      ? 'error'
      : projects.data && projects.data.items.length === 0
        ? 'empty'
        : 'success';

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Dashboard"
        title="Your research projects"
        description="One workspace per project connecting literature, datasets, experiments, tasks and analytics."
        actions={
          <Button
            onClick={() => setDialogOpen(true)}
            leadingIcon={<span aria-hidden="true">+</span>}
          >
            Create project
          </Button>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <label className="flex-1 min-w-[220px] text-xs font-medium text-ink-500">
          Search projects
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter by title…"
            className="mt-1 w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm text-ink-900"
          />
        </label>
        <label className="text-xs font-medium text-ink-500">
          Status
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as ProjectStatus | '')}
            className="mt-1 block rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm text-ink-900"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
      </div>

      <StateView
        state={state}
        error={
          projects.error instanceof Error ? projects.error.message : 'Unable to load projects.'
        }
        onRetry={() => void projects.refetch()}
        emptyTitle="No projects yet"
        emptyDescription="Create your first research project to start connecting papers, datasets and experiments."
        emptyAction={<Button onClick={() => setDialogOpen(true)}>Create project</Button>}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.data?.items.map((project) => (
            <Link
              key={project.id}
              to={`/projects/${project.id}`}
              className="rf-card group flex flex-col justify-between p-5 transition-colors hover:border-brand-500"
            >
              <div>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <RoleBadge role={project.myRole} />
                  {project.status === 'ARCHIVED' && <Badge tone="amber">Archived</Badge>}
                </div>
                <h2 className="text-base font-semibold text-ink-900 group-hover:text-brand-700">
                  {project.title}
                </h2>
                {project.researchArea && (
                  <p className="mt-1 text-xs uppercase tracking-wide text-ink-500">
                    {project.researchArea}
                  </p>
                )}
                {project.description && (
                  <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm text-ink-700">
                    {project.description}
                  </p>
                )}
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-paper-200 pt-3 text-xs text-ink-500">
                <span>Created {project.createdAt.slice(0, 10)}</span>
                <span className="font-medium text-brand-700 group-hover:underline">Open →</span>
              </div>
            </Link>
          ))}
        </div>
      </StateView>

      {dialogOpen && (
        <CreateProjectDialog
          onClose={() => setDialogOpen(false)}
          onCreated={(project) => {
            setDialogOpen(false);
            showToast(`Project "${project.title}" created.`, 'success');
            void projects.refetch();
          }}
        />
      )}
    </div>
  );
}
