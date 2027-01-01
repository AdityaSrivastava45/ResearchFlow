import { Link } from 'react-router';
import { Badge, RoleBadge } from '../../components/ui/Badge.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/Card.js';
import { EmptyState } from '../../components/ui/EmptyState.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { StateView } from '../../components/ui/StateView.js';
import { ApiError } from '../../lib/api-client.js';
import { useActivity } from './useProjects.js';
import { useProjectContext } from './project-context.js';

/** SCR-005: project details, module counts and 10 latest activity items (FR-012). */
export function ProjectOverviewPage() {
  const { project } = useProjectContext();
  const activity = useActivity(project.id, 10);

  const counts = [
    { label: 'Papers', value: project.counts?.papers ?? 0, hint: 'Literature · Sprint 3' },
    { label: 'Datasets', value: project.counts?.datasets ?? 0, hint: 'Datasets · Sprint 3' },
    {
      label: 'Experiments',
      value: project.counts?.experiments ?? 0,
      hint: 'Experiments · Sprint 4',
    },
    { label: 'Open tasks', value: project.counts?.openTasks ?? 0, hint: 'Tasks · Sprint 4' },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Project overview"
        title={project.title}
        description={project.description ?? undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <RoleBadge role={project.myRole} />
            {project.status === 'ARCHIVED' && <Badge tone="amber">Archived</Badge>}
            {project.myRole === 'OWNER' && (
              <Link
                to={`/projects/${project.id}/settings`}
                className="rounded-lg border border-paper-200 bg-white px-4 py-2 text-sm font-medium text-ink-900 hover:bg-paper-100"
              >
                Settings
              </Link>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {counts.map((count) => (
          <Card key={count.label} className="p-5">
            <p className="text-xs uppercase tracking-wide text-ink-500">{count.label}</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-ink-900">{count.value}</p>
            <p className="mt-2 text-[11px] text-ink-500">{count.hint}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Project details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-500">Research area</p>
              <p className="mt-0.5 text-ink-900">{project.researchArea ?? 'Not specified'}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-500">Timeline</p>
              <p className="mt-0.5 text-ink-900">
                {project.startDate ?? '—'} → {project.targetDate ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-ink-500">Version</p>
              <p className="mt-0.5 font-mono text-ink-900">v{project.version}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Latest activity</CardTitle>
              <CardDescription>Most recent project events, newest first</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <StateView
              state={activity.isPending ? 'loading' : activity.isError ? 'error' : 'success'}
              error={
                activity.error instanceof ApiError
                  ? activity.error.message
                  : 'Unable to load activity.'
              }
              onRetry={() => void activity.refetch()}
            >
              {activity.data && activity.data.items.length > 0 ? (
                <ul className="divide-y divide-paper-200">
                  {activity.data.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm"
                    >
                      <div>
                        <span className="font-medium text-ink-900">{item.actor.name}</span>{' '}
                        <span className="text-ink-700">{item.summary}</span>
                      </div>
                      <time className="font-mono text-xs text-ink-500" dateTime={item.createdAt}>
                        {item.createdAt.slice(0, 16).replace('T', ' ')} UTC
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="No activity yet"
                  description="Changes to this project will appear here."
                />
              )}
            </StateView>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
