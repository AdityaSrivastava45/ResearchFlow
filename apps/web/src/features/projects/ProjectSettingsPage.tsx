import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { ProjectPatch } from '@researchflow/shared';
import { Button } from '../../components/ui/Button.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/Card.js';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { useToast } from '../../components/ui/Toast.js';
import { ApiError } from '../../lib/api-client.js';
import { NotFoundScreen } from '../foundation/NotFoundScreen.js';
import { ProjectEditForm } from './ProjectForm.js';
import { useProjectContext } from './project-context.js';
import { useDeleteProject, useUpdateProject } from './useProjects.js';

/** SCR-006: project form, archive/unarchive and exact-title delete zone (FR-013..015). */
export function ProjectSettingsPage() {
  const { project, refetch } = useProjectContext();
  const update = useUpdateProject(project.id);
  const remove = useDeleteProject();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [error, setError] = useState<ApiError | null>(null);
  const [conflict, setConflict] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [archiveDialog, setArchiveDialog] = useState(false);

  if (project.myRole !== 'OWNER') {
    return <NotFoundScreen />;
  }

  const handleUpdate = async (input: ProjectPatch) => {
    setError(null);
    setConflict(false);
    try {
      await update.mutateAsync(input);
      showToast('Project details saved.', 'success');
      refetch();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VERSION_CONFLICT') {
        setConflict(true);
      } else {
        setError(err instanceof ApiError ? err : null);
      }
    }
  };

  const handleArchiveToggle = async () => {
    setArchiveDialog(false);
    setError(null);
    try {
      await update.mutateAsync({
        status: project.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED',
        version: project.version,
      });
      showToast(
        project.status === 'ARCHIVED' ? 'Project unarchived.' : 'Project archived.',
        'success',
      );
      refetch();
    } catch (err) {
      setError(err instanceof ApiError ? err : null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Project settings"
        title={project.title}
        description="Owner controls for project details, archiving and deletion."
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
            <CardDescription>
              Changes are checked against the latest version to prevent overwrites.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ProjectEditForm
              project={project}
              onSubmit={(input) => {
                void handleUpdate(input);
              }}
              onReload={() => {
                setConflict(false);
                refetch();
              }}
              pending={update.isPending}
              conflict={conflict}
              error={error}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>
                {project.status === 'ARCHIVED' ? 'Unarchive project' : 'Archive project'}
              </CardTitle>
              <CardDescription>
                {project.status === 'ARCHIVED'
                  ? 'Restore write access for Owners and Collaborators.'
                  : 'Archived projects become read-only for all roles.'}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Button variant="secondary" onClick={() => setArchiveDialog(true)}>
              {project.status === 'ARCHIVED' ? 'Unarchive' : 'Archive'}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-danger-100">
          <CardHeader>
            <div>
              <CardTitle className="text-danger-600">Delete project</CardTitle>
              <CardDescription>
                Permanently removes all project data. Type the exact project title to confirm.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="block text-xs font-medium text-ink-500">
              Exact project title
              <input
                type="text"
                value={confirmTitle}
                onChange={(event) => setConfirmTitle(event.target.value)}
                placeholder={project.title}
                className="mt-1 w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm text-ink-900"
              />
            </label>
            <Button
              variant="danger"
              disabled={confirmTitle !== project.title}
              loading={remove.isPending}
              onClick={() => {
                void remove
                  .mutateAsync({ pid: project.id, input: { confirmTitle } })
                  .then(() => {
                    showToast('Project deleted.', 'success');
                    void navigate('/', { replace: true });
                  })
                  .catch((err: unknown) => setError(err instanceof ApiError ? err : null));
              }}
            >
              Delete project
            </Button>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={archiveDialog}
        title={project.status === 'ARCHIVED' ? 'Unarchive project?' : 'Archive project?'}
        itemName={project.title}
        confirmLabel={project.status === 'ARCHIVED' ? 'Unarchive' : 'Archive'}
        description={
          project.status === 'ARCHIVED'
            ? 'Content writes will be re-enabled.'
            : 'Content writes will be blocked until you unarchive it.'
        }
        onCancel={() => setArchiveDialog(false)}
        onConfirm={() => void handleArchiveToggle()}
      />
    </div>
  );
}
