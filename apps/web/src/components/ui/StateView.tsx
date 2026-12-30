import type { ReactNode } from 'react';
import { Button } from './Button.js';
import { EmptyState } from './EmptyState.js';
import { SkeletonCards } from './Skeleton.js';

/** PRD §7.1: consistent loading, empty, error and success states on every data screen. */
export function StateView({
  state,
  error,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onRetry,
  children,
}: {
  state: 'loading' | 'empty' | 'error' | 'success';
  error?: string | undefined;
  emptyTitle?: string | undefined;
  emptyDescription?: string | undefined;
  emptyAction?: ReactNode | undefined;
  onRetry?: (() => void) | undefined;
  children: ReactNode;
}) {
  if (state === 'loading') return <SkeletonCards />;
  if (state === 'error') {
    return (
      <div role="alert" className="rf-card flex flex-col items-center px-6 py-12 text-center">
        <h3 className="text-base font-semibold text-ink-900">Something went wrong</h3>
        <p className="mt-1 max-w-md text-sm text-danger-600">{error ?? 'Unable to load data.'}</p>
        {onRetry && (
          <Button className="mt-5" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    );
  }
  if (state === 'empty') {
    return (
      <EmptyState
        title={emptyTitle ?? 'Nothing here yet'}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }
  return <>{children}</>;
}
