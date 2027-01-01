import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Button } from '../components/ui/Button.js';
import { EmptyState } from '../components/ui/EmptyState.js';
import { SkeletonCards } from '../components/ui/Skeleton.js';
import { useMe } from '../features/auth/useAuth.js';

/** FR-004: guards authenticated routes and preserves the return-to path on login. */
export function ProtectedRoute({ children }: { children?: ReactNode }) {
  const { data: me, isPending, isError, refetch } = useMe();
  const location = useLocation();

  if (isPending) {
    return (
      <div className="mx-auto max-w-5xl py-10" role="status" aria-label="Loading account">
        <SkeletonCards count={2} />
      </div>
    );
  }

  if (isError || !me) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <div className="mx-auto max-w-xl py-12">
        <EmptyState
          title="Sign in to continue"
          description="Your session has expired or you are not signed in. Sign in and you will return to this page."
          action={
            <div className="flex items-center gap-2">
              <a
                href={`/login?next=${next}`}
                className="inline-flex items-center justify-center rounded-lg border border-brand-600 bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Sign in
              </a>
              <Button variant="secondary" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return <>{children ?? <Outlet context={{ me }} />}</>;
}
