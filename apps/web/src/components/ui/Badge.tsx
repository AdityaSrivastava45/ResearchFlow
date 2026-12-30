import type { ExperimentStatus, ReadingStatus, Role, TaskStatus } from '@researchflow/shared';
import { cn } from '../../lib/cn.js';

export type BadgeTone = 'neutral' | 'brand' | 'amber' | 'danger' | 'success';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-paper-100 text-ink-700 border-paper-200',
  brand: 'bg-brand-100 text-brand-700 border-brand-100',
  amber: 'bg-amber-100 text-amber-600 border-amber-100',
  danger: 'bg-danger-100 text-danger-600 border-danger-100',
  success: 'bg-emerald-100 text-emerald-800 border-emerald-100',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const ROLE_TONES: Record<Role, BadgeTone> = {
  OWNER: 'brand',
  COLLABORATOR: 'amber',
  VIEWER: 'neutral',
};

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={ROLE_TONES[role]}>{role.charAt(0) + role.slice(1).toLowerCase()}</Badge>;
}

const STATUS_TONES: Record<ExperimentStatus | TaskStatus | ReadingStatus, BadgeTone> = {
  PLANNED: 'neutral',
  RUNNING: 'amber',
  COMPLETED: 'success',
  FAILED: 'danger',
  TODO: 'neutral',
  IN_PROGRESS: 'amber',
  DONE: 'success',
  TO_READ: 'neutral',
  READING: 'amber',
  READ: 'success',
};

export function StatusBadge({ status }: { status: ExperimentStatus | TaskStatus | ReadingStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{status.replace('_', ' ')}</Badge>;
}
