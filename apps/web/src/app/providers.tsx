import { useEffect, useMemo, type ReactNode } from 'react';
import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { ToastProvider } from '../components/ui/Toast.js';
import { ME_QUERY_KEY } from '../features/auth/useAuth.js';
import { apiClient } from '../lib/api-client.js';
import { createQueryClient } from '../lib/query-client.js';
import { ServerStatusProvider } from './server-status.js';

/** FR-004: on 401 clear auth state and return to the originally requested path after login. */
function AuthRedirectBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  useEffect(() => {
    apiClient.setCallbacks({
      onUnauthenticated: () => {
        queryClient.setQueryData(ME_QUERY_KEY, null);
        if (location.pathname === '/login' || location.pathname === '/register') return;
        const next = `${location.pathname}${location.search}`;
        void navigate(`/login?next=${encodeURIComponent(next)}`, { replace: true });
      },
    });
  }, [navigate, location.pathname, location.search, queryClient]);

  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const queryClient = useMemo(() => createQueryClient(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ServerStatusProvider>
          <AuthRedirectBridge />
          {children}
        </ServerStatusProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
