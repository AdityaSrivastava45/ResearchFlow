import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StateView } from './StateView.js';

describe('§7.1 consistent data states', () => {
  it('shows a skeleton while loading', () => {
    render(<StateView state="loading">Content</StateView>);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });

  it('shows an empty state with its action', () => {
    render(
      <StateView state="empty" emptyTitle="No papers yet" emptyAction={<button>Add paper</button>}>
        Content
      </StateView>,
    );
    expect(screen.getByText('No papers yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add paper' })).toBeInTheDocument();
  });

  it('shows an error message with Retry', async () => {
    const onRetry = vi.fn();
    render(
      <StateView state="error" error="Database unavailable" onRetry={onRetry}>
        Content
      </StateView>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Database unavailable');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('renders children on success', () => {
    render(<StateView state="success">Loaded content</StateView>);
    expect(screen.getByText('Loaded content')).toBeInTheDocument();
  });
});
