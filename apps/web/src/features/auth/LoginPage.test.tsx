import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui/Toast.js';
import { apiClient, ApiError } from '../../lib/api-client.js';
import { LoginPage } from './LoginPage.js';

function renderLogin(next = '') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[`/login${next}`]}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <LoginPage />
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('SCR-002 login screen', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows inline validation errors from shared schemas before submitting', async () => {
    const post = vi.spyOn(apiClient, 'post');
    renderLogin();

    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid email address')).toBeInTheDocument();
    expect(screen.getByText(/Too small: expected string/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByText(/Forgot password\? Contact the administrator/)).toBeInTheDocument();
  });

  it('shows an inline error message on 401 INVALID_CREDENTIALS', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(
      new ApiError(401, 'UNAUTHENTICATED', 'Sign in required', undefined, 'req_1'),
    );
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password', undefined, 'req_2'),
    );
    renderLogin();

    await userEvent.type(screen.getByLabelText(/^Email/), 'ada@example.com');
    await userEvent.type(screen.getByLabelText(/^Password/), 'WrongPassword1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
  });
});
