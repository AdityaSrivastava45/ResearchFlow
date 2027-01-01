import { useQuery } from '@tanstack/react-query';
import { Outlet, useLocation, useNavigate } from 'react-router';
import type { Project } from '@researchflow/shared';
import { apiClient } from '../lib/api-client.js';
import { useLogout, useMe } from '../features/auth/useAuth.js';
import { AppShell } from './AppShell.js';

export function AppLayout() {
  const { data: me } = useMe();
  const logout = useLogout();
  const location = useLocation();
  const navigate = useNavigate();
  const projectId = location.pathname.match(/^\/projects\/([0-9a-f-]{36})/)?.[1];

  const projects = useQuery({
    queryKey: ['projects', 'switcher'],
    queryFn: () => apiClient.get<{ items: Project[] }>('/api/v1/projects?pageSize=100'),
    enabled: Boolean(me),
  });

  const names = projects.data?.items ?? [];
  const switchOptions = names.map((item) => ({
    id: item.id,
    title: item.title,
  }));
  const activeTitle = switchOptions.find((item) => item.id === projectId)?.title;

  return (
    <AppShell
      projectId={projectId}
      projectTitle={activeTitle}
      projects={switchOptions}
      userName={me?.name}
      userEmail={me?.email}
      onLogout={() => logout.mutate()}
      onProjectChange={(id) => {
        void navigate(`/projects/${id}`);
      }}
    >
      <Outlet />
    </AppShell>
  );
}
