import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Activity,
  DeleteProjectIn,
  Project,
  ProjectIn,
  ProjectPatch,
  ProjectStatus,
} from '@researchflow/shared';
import { apiClient } from '../../lib/api-client.js';

export const PROJECTS_KEY = ['projects'] as const;
export const projectKey = (pid: string) => ['projects', pid] as const;
export const activityKey = (pid: string) => ['projects', pid, 'activity'] as const;

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export function useProjects(
  options: {
    q?: string;
    status?: ProjectStatus | '';
    page?: number;
    pageSize?: number;
  } = {},
) {
  const params = new URLSearchParams();
  if (options.q) params.set('q', options.q);
  if (options.status) params.set('status', options.status);
  if (options.page) params.set('page', String(options.page));
  if (options.pageSize) params.set('pageSize', String(options.pageSize));
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return useQuery({
    queryKey: [...PROJECTS_KEY, 'list', options.q ?? '', options.status ?? '', options.page ?? 1],
    queryFn: () => apiClient.get<Page<Project>>(`/api/v1/projects${suffix}`),
  });
}

export function useProject(pid: string) {
  return useQuery({
    queryKey: projectKey(pid),
    queryFn: () => apiClient.get<Project>(`/api/v1/projects/${pid}`),
    enabled: Boolean(pid),
  });
}

export function useActivity(pid: string, pageSize = 10) {
  return useQuery({
    queryKey: [...activityKey(pid), pageSize],
    queryFn: () =>
      apiClient.get<Page<Activity>>(`/api/v1/projects/${pid}/activity?pageSize=${pageSize}`),
    enabled: Boolean(pid),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectIn) => apiClient.post<Project>('/api/v1/projects', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PROJECTS_KEY });
    },
  });
}

export function useUpdateProject(pid: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectPatch) => apiClient.patch<Project>(`/api/v1/projects/${pid}`, input),
    onSuccess: (project) => {
      queryClient.setQueryData(projectKey(pid), project);
      void queryClient.invalidateQueries({ queryKey: PROJECTS_KEY });
      void queryClient.invalidateQueries({ queryKey: activityKey(pid) });
    },
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pid, input }: { pid: string; input: DeleteProjectIn }) =>
      apiClient.request<void>(`/api/v1/projects/${pid}`, {
        method: 'DELETE',
        body: JSON.stringify(input),
      }),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({ queryKey: PROJECTS_KEY });
      queryClient.removeQueries({ queryKey: projectKey(vars.pid) });
    },
  });
}
