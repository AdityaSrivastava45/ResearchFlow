import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConflictBanner } from './ConflictBanner.js';

describe('FR-076 conflict banner', () => {
  it('offers reload and preserves unsaved text via copy', async () => {
    const onReload = vi.fn();
    const writeText = vi.fn();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<ConflictBanner onReload={onReload} unsavedText="my draft" />);

    expect(screen.getByText(/updated elsewhere/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reload latest' }));
    expect(onReload).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Keep my text to copy' }));
    expect(writeText).toHaveBeenCalledWith('my draft');
  });
});
