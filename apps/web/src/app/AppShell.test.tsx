import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AppShell } from './AppShell.js';
import { ServerStatusProvider } from './server-status.js';
import { MODULE_NAV_ITEMS } from '../lib/navigation.js';

function renderShell(projectId?: string) {
  return render(
    <MemoryRouter>
      <ServerStatusProvider>
        <AppShell projectId={projectId}>Body</AppShell>
      </ServerStatusProvider>
    </MemoryRouter>,
  );
}

describe('§7.1 AppShell responsive navigation', () => {
  it('renders all nine project navigation entries and a mobile drawer trigger', async () => {
    renderShell();
    for (const item of MODULE_NAV_ITEMS) {
      expect(screen.getAllByText(item.label).length).toBeGreaterThan(0);
    }
    const toggle = screen.getByRole('button', { name: 'Open navigation' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('disables module links when no project is active', () => {
    renderShell();
    expect(screen.getAllByText('Literature')[0]).toHaveAttribute('aria-disabled', 'true');
  });

  it('renders active module links when a project is provided and nav items are enabled', () => {
    const enabled = MODULE_NAV_ITEMS.map((item) => ({ ...item, available: true }));
    render(
      <MemoryRouter>
        <ServerStatusProvider>
          <AppShell
            projectId="00000000-0000-4000-8000-000000000001"
            navItems={enabled}
            projectTitle="Demo project"
          >
            Body
          </AppShell>
        </ServerStatusProvider>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'Literature' });
    expect(link).toHaveAttribute('href', '/projects/00000000-0000-4000-8000-000000000001/papers');
  });
});
