import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { cn } from '../lib/cn.js';
import { MODULE_NAV_ITEMS, type NavItem } from '../lib/navigation.js';
import { useServerStatus } from './server-status.js';

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn('h-8 w-8 shrink-0', className)}>
      <rect width="48" height="48" rx="12" fill="#16232e" />
      <path d="M12 14h12a5 5 0 0 1 5 5v16a4 4 0 0 0-4-4H12V14Z" fill="#f7f6f2" />
      <path d="M36 14H24a5 5 0 0 0-5 5v16a4 4 0 0 1 4-4h13V14Z" fill="#0f6b60" />
      <circle cx="24" cy="20" r="2.5" fill="#e2a44c" />
    </svg>
  );
}

export interface AppShellProps {
  children?: ReactNode;
  projectId?: string | undefined;
  projectTitle?: string | undefined;
  navItems?: readonly NavItem[] | undefined;
  userName?: string | undefined;
  userEmail?: string | undefined;
  projects?: readonly { id: string; title: string }[] | undefined;
  onLogout?: (() => void) | undefined;
  onProjectChange?: ((projectId: string) => void) | undefined;
}

/** PRD §7.1: top bar + responsive project sidebar (drawer below 768 px). */
export function AppShell({
  children,
  projectId,
  projectTitle,
  navItems = MODULE_NAV_ITEMS,
  userName,
  userEmail,
  projects,
  onLogout,
  onProjectChange,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { waking } = useServerStatus();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-paper-200 px-4 py-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-500">
          Project workspace
        </p>
        <p className="mt-1 truncate text-sm font-semibold text-ink-900">
          {projectTitle ?? 'No project selected'}
        </p>
      </div>
      <nav aria-label="Project navigation" className="flex-1 overflow-y-auto px-2 py-4">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const active = Boolean(projectId && item.available);
            const className =
              'flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors';
            return (
              <li key={item.label}>
                {active ? (
                  <NavLink
                    to={`/projects/${projectId}${item.path ? `/${item.path}` : ''}`}
                    end={item.path === ''}
                    className={({ isActive }) =>
                      cn(
                        className,
                        isActive
                          ? 'bg-brand-100 text-brand-700'
                          : 'text-ink-700 hover:bg-paper-100',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ) : (
                  <span
                    aria-disabled="true"
                    title="Available once a project is created"
                    className={cn(className, 'cursor-not-allowed text-ink-500/70')}
                  >
                    {item.label}
                    <span className="font-mono text-[10px] opacity-70">→</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-paper-200 px-4 py-3 text-xs text-ink-500">
        <Link to="/account" className="font-medium text-brand-700 hover:underline">
          Account settings
        </Link>
        <p className="mt-1">Module routes activate as their sprint lands.</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-paper-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <button
            type="button"
            aria-label={drawerOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={drawerOpen}
            aria-controls="rf-sidebar"
            onClick={() => setDrawerOpen((open) => !open)}
            className="rounded-lg border border-paper-200 p-2 text-ink-700 hover:bg-paper-100 md:hidden"
          >
            <span aria-hidden="true" className="block text-lg leading-none">
              {drawerOpen ? '×' : '☰'}
            </span>
          </button>

          <Link to="/" className="flex items-center gap-2.5 rounded-md">
            <BrandMark />
            <span className="text-base font-semibold tracking-tight text-ink-900">
              ResearchFlow
            </span>
          </Link>

          <div className="mx-2 hidden h-6 w-px bg-paper-200 sm:block" />

          <div className="hidden min-w-0 flex-1 items-center sm:flex">
            {projects && projects.length > 0 && onProjectChange ? (
              <label className="flex min-w-0 items-center gap-2 text-xs text-ink-500">
                <span className="sr-only">Switch project</span>
                <select
                  aria-label="Switch project"
                  value={projectId ?? ''}
                  onChange={(event) => onProjectChange(event.target.value)}
                  className="max-w-xs truncate rounded-lg border border-paper-200 bg-paper-50 px-3 py-1.5 text-xs font-medium text-ink-900"
                >
                  <option value="">Select a project…</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="truncate rounded-lg border border-dashed border-paper-200 bg-paper-50 px-3 py-1.5 text-xs text-ink-500">
                {projectTitle ?? 'No projects yet'}
              </span>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            {waking && (
              <span
                role="status"
                className="rounded-full border border-amber-100 bg-amber-100 px-3 py-1 text-xs font-medium text-amber-600"
              >
                Waking server…
              </span>
            )}
            {userName && (
              <div className="flex items-center gap-2">
                <div className="hidden text-right sm:block">
                  <p className="text-xs font-semibold text-ink-900">{userName}</p>
                  {userEmail && <p className="text-[11px] text-ink-500">{userEmail}</p>}
                </div>
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="rounded-lg border border-paper-200 px-2 py-1.5 text-xs font-medium text-ink-700 hover:bg-paper-100 sm:px-3"
                  >
                    Log out
                  </button>
                )}
              </div>
            )}
            <Link
              to="/account"
              aria-label="Account settings"
              className="hidden rounded-lg border border-paper-200 px-2.5 py-1.5 text-xs font-medium text-ink-700 hover:bg-paper-100 sm:inline-flex"
            >
              Account
            </Link>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-40 bg-ink-950/40 md:hidden"
        />
      )}

      <div className="mx-auto flex w-full max-w-[1600px]">
        <aside
          id="rf-sidebar"
          aria-label="Sidebar"
          className={cn(
            'w-64 shrink-0 border-r border-paper-200 bg-white/70',
            drawerOpen
              ? 'fixed inset-y-16 left-0 z-40 block shadow-xl md:static md:shadow-none'
              : 'hidden md:block',
          )}
        >
          {sidebarContent}
        </aside>

        <main id="main-content" className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
