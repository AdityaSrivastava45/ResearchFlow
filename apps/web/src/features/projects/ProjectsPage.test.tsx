import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/Toast.js';
import { apiClient, ApiError } from '../../lib/api-client.js';
import { ProjectsPage } from './ProjectsPage.js';

function renderProjects() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ProjectsPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('SCR-003 projects dashboard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('provides an empty state with a create action when there are no projects', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ items: [], page: 1, pageSize: 100, total: 0 });
    renderProjects();

    expect(await screen.findByText('No projects yet')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Create project' })[0]!);
    expect(screen.getByRole('dialog', { name: 'Create a research project' })).toBeInTheDocument();
  });

  it('shows an error state with Retry when loading fails', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Internal server error', undefined, 'req_1'),
    );
    renderProjects();

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('renders project cards with role badges from API data', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      items: [
        {
          id: '00000000-0000-4000-8000-000000000001',
          title: 'Vision Transformer Study',
          description: null,
          researchArea: 'Computer Vision',
          status: 'ACTIVE',
          startDate: null,
          targetDate: null,
          myRole: 'OWNER',
          version: 1,
          createdAt: '2026-12-30T00:00:00.000Z',
          updatedAt: '2026-12-30T00:00:00.000Z',
        },
      ],
      page: 1,
      pageSize: 100,
      total: 1,
    });
    renderProjects();

    expect(await screen.findByText('Vision Transformer Study')).toBeInTheDocument();
    expect(screen.getByText('Owner')).toBeInTheDocument();
    expect(screen.getByText('Computer Vision')).toBeInTheDocument();
  });
});
