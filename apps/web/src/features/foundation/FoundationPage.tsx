import { useQuery } from '@tanstack/react-query';
import { Badge, type BadgeTone } from '../../components/ui/Badge.js';
import { Button } from '../../components/ui/Button.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/Card.js';
import { DataTable } from '../../components/ui/DataTable.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { StateView } from '../../components/ui/StateView.js';
import { useToast } from '../../components/ui/Toast.js';
import { useServerStatus } from '../../app/server-status.js';
import { apiClient, ApiError } from '../../lib/api-client.js';
import { MODULE_ROADMAP } from '../../lib/navigation.js';

interface HealthResponse {
  status: 'ok';
  commit: string;
}

interface ReadyResponse {
  status: 'ready';
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return <Badge tone={ok ? 'success' : 'danger'}>{label}</Badge>;
}

/** Genuine Sprint 1 status screen: exercises /health and /ready through the shared API client. */
export function FoundationPage() {
  const { showToast } = useToast();
  const { requestId } = useServerStatus();

  const health = useQuery({
    queryKey: ['foundation', 'health'],
    queryFn: () => apiClient.get<HealthResponse>('/health'),
    retry: false,
  });
  const ready = useQuery({
    queryKey: ['foundation', 'ready'],
    queryFn: () => apiClient.get<ReadyResponse>('/ready'),
    retry: false,
  });

  const tone: BadgeTone = ready.isSuccess ? 'brand' : 'amber';

  const refresh = () => {
    void Promise.all([health.refetch(), ready.refetch()]).then(() => {
      showToast('Service checks refreshed.', 'success');
    });
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Workspace foundation"
        title="ResearchFlow is ready to build on"
        description="Sprint 1 delivers the contracts, architecture, infrastructure and application shell. Live service checks below talk directly to the API."
        actions={
          <Button
            variant="secondary"
            onClick={refresh}
            loading={health.isFetching || ready.isFetching}
          >
            Retry checks
          </Button>
        }
      />

      <div className="mb-6 rounded-xl border border-brand-100 bg-brand-100/50 px-5 py-4 text-sm text-brand-700">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone}>Sprint 1 · G1</Badge>
          <span>
            Every data screen will share these loading, empty, error and success patterns.
          </span>
        </div>
      </div>

      <StateView
        state={
          health.isPending || ready.isPending
            ? 'loading'
            : health.isError || ready.isError
              ? 'error'
              : 'success'
        }
        error={
          health.error instanceof ApiError
            ? `${health.error.code}: ${health.error.message}`
            : ready.error instanceof ApiError
              ? `${ready.error.code}: ${ready.error.message}`
              : 'Unable to reach the API.'
        }
        onRetry={refresh}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Liveness · /health</CardTitle>
                <CardDescription>HTTP 200 without any database query</CardDescription>
              </div>
              <StatusPill ok={health.isSuccess} label={health.isSuccess ? 'Operational' : 'Down'} />
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-ink-700">
                Commit:{' '}
                <code className="rounded bg-paper-100 px-1.5 py-0.5 font-mono text-xs">
                  {health.data?.commit ?? '—'}
                </code>
              </p>
              <p className="text-xs text-ink-500">
                The load balancer can use this endpoint even while the database is suspended.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Readiness · /ready</CardTitle>
                <CardDescription>Verifies database connectivity with SELECT 1</CardDescription>
              </div>
              <StatusPill ok={ready.isSuccess} label={ready.isSuccess ? 'Ready' : 'Unavailable'} />
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-ink-700">
                Database:{' '}
                <span className="font-medium">
                  {ready.isSuccess ? 'reachable' : 'not reachable (503 when unavailable)'}
                </span>
              </p>
              <p className="text-xs text-ink-500">
                {requestId
                  ? `Last request ID: ${requestId}`
                  : 'Request IDs are returned on every response.'}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6">
          <CardHeader>
            <div>
              <CardTitle>Eight planned modules</CardTitle>
              <CardDescription>
                Architecture and data contracts are documented in docs/design.md and
                docs/backlog.md.
              </CardDescription>
            </div>
            <Badge tone="neutral">M1–M8</Badge>
          </CardHeader>
          <CardContent>
            <DataTable
              caption="ResearchFlow modules and their target sprint"
              rows={MODULE_ROADMAP}
              rowKey={(row) => row.code}
              columns={[
                {
                  key: 'code',
                  header: 'Module',
                  render: (row) => (
                    <span className="font-mono text-xs font-semibold text-brand-700">
                      {row.code}
                    </span>
                  ),
                },
                { key: 'name', header: 'Scope', render: (row) => row.name },
                { key: 'sprint', header: 'Target', render: (row) => row.sprint, align: 'right' },
              ]}
            />
          </CardContent>
        </Card>
      </StateView>
    </div>
  );
}
