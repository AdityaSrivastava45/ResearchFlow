import { useMemo, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../components/ui/Toast.js';
import { createQueryClient } from '../lib/query-client.js';
import { ServerStatusProvider } from './server-status.js';

export function AppProviders({ children }: { children: ReactNode }) {
  const queryClient = useMemo(() => createQueryClient(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ServerStatusProvider>{children}</ServerStatusProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
