/** Only relative in-app paths are accepted as post-login return targets (FR-004). */
export function safeNextPath(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}

export interface NavItem {
  label: string;
  path: string;
  /** ProjectLayout activates Overview and Settings in Sprint 2; other modules unlock in Sprints 3–5. */
  available: boolean;
}

export const MODULE_NAV_ITEMS: NavItem[] = [
  { label: 'Overview', path: '', available: false },
  { label: 'Literature', path: 'papers', available: false },
  { label: 'Datasets', path: 'datasets', available: false },
  { label: 'Experiments', path: 'experiments', available: false },
  { label: 'Tasks', path: 'tasks', available: false },
  { label: 'Analytics', path: 'analytics', available: false },
  { label: 'Members', path: 'members', available: false },
  { label: 'Activity', path: 'activity', available: false },
  { label: 'Settings', path: 'settings', available: false },
];

export const MODULE_ROADMAP = [
  { code: 'M1', name: 'Authentication & Users', sprint: 'Sprint 2' },
  { code: 'M2', name: 'Research Projects', sprint: 'Sprint 2' },
  { code: 'M3', name: 'Literature', sprint: 'Sprint 3' },
  { code: 'M4', name: 'Datasets', sprint: 'Sprint 3' },
  { code: 'M5', name: 'Experiments & Comparison', sprint: 'Sprint 4' },
  { code: 'M6', name: 'Tasks & Milestones', sprint: 'Sprint 4' },
  { code: 'M7', name: 'Analytics & Reporting', sprint: 'Sprint 5' },
  { code: 'M8', name: 'Collaboration & Access', sprint: 'Sprint 2 / 5' },
] as const;
