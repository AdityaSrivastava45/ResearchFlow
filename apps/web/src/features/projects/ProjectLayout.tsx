import { Outlet, useParams } from 'react-router';
import { AppShell } from '../../app/AppShell.js';
import { Badge } from '../../components/ui/Badge.js';
import { NotFoundScreen } from '../foundation/NotFoundScreen.js';
import { MODULE_NAV_ITEMS } from '../../lib/navigation.js';
import { SkeletonCards } from '../../components/ui/Skeleton.js';
import { StateView } from '../../components/ui/StateView.js';
import { ApiError } from '../../lib/api-client.js';
import type { ProjectLayoutContext } from './project-context.js';
import { useProject } from './useProjects.js';

/** SCR-005 / SCR-006 shared layout: project sidebar, archived banner, no-access handling. */
export function ProjectLayout() {
  const { pid = '' } = useParams();
  const project = useProject(pid);
  const data = project.data;

  if (project.isPending) {
    return (
      <AppShell>
        <SkeletonCards count={3} />
      </AppShell>
    );
  }

  if (project.isError || !data) {
    return (
      <AppShell>
        <StateView
          state="error"
          error={
            project.error instanceof ApiError && project.error.status === 404
              ? 'You do not have access to this project, or it does not exist.'
              : 'Unable to load this project.'
          }
          onRetry={() => void project.refetch()}
        >
          <NotFoundScreen />
        </StateView>
      </AppShell>
    );
  }

  const navItems = MODULE_NAV_ITEMS.map((item) => {
    if (item.label === 'Overview') return { ...item, available: true };
    if (item.label === 'Settings') return { ...item, available: data.myRole === 'OWNER' };
    return item;
  });

  return (
    <AppShell projectId={data.id} projectTitle={data.title} navItems={navItems}>
      {data.status === 'ARCHIVED' && (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-100/70 px-5 py-3 text-sm text-amber-600"
        >
          <Badge tone="amber">Archived</Badge>
          <span>This project is read-only. An Owner can unarchive or delete it from Settings.</span>
        </div>
      )}
      <Outlet
        context={
          { project: data, refetch: () => void project.refetch() } satisfies ProjectLayoutContext
        }
      />
    </AppShell>
  );
}
