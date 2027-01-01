import type { Request, RequestHandler } from 'express';
import { ROLE_RANK, uuidSchema, type Role } from '@researchflow/shared';
import type { DbClient, DbTransaction } from '../../core/db.js';
import { AppError } from '../../core/errors.js';
import { currentAuth } from '../auth/middleware.js';

export interface MemberProjectContext {
  id: string;
  title: string;
  status: 'ACTIVE' | 'ARCHIVED';
  version: number;
  role: Role;
}

/** PRD §3 rules 2 & 3: non-members get 404, insufficient roles get 403. */
export const requireMember = (prisma: DbClient, minRole: Role): RequestHandler => {
  return async (req, _res, next) => {
    try {
      const pid = uuidSchema.safeParse(req.params.pid);
      if (!pid.success) {
        next(new AppError(404, 'NOT_FOUND', 'Project not found'));
        return;
      }
      const auth = currentAuth(req);
      const membership = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId: pid.data, userId: auth.user.id } },
        include: { project: true },
      });
      if (!membership) {
        next(new AppError(404, 'NOT_FOUND', 'Project not found'));
        return;
      }
      if (ROLE_RANK[membership.role] < ROLE_RANK[minRole]) {
        next(new AppError(403, 'FORBIDDEN', 'Insufficient role for this project'));
        return;
      }
      req.projectRole = membership.role;
      req.projectContext = {
        id: membership.project.id,
        title: membership.project.title,
        status: membership.project.status,
        version: membership.project.version,
        role: membership.role,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
};

export function projectContextOf(req: Request): MemberProjectContext {
  if (!req.projectContext) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Project context unavailable');
  }
  return req.projectContext;
}

/** PRD §3 rule 4: archived projects reject content writes with 409. */
export function assertNotArchived(project: { status: 'ACTIVE' | 'ARCHIVED' }): void {
  if (project.status === 'ARCHIVED') {
    throw new AppError(409, 'PROJECT_ARCHIVED', 'Archived projects are read-only');
  }
}

export function assertOwner(role: Role | undefined): void {
  if (role !== 'OWNER') {
    throw new AppError(403, 'FORBIDDEN', 'Owner role required');
  }
}

/** C* delete rule: Collaborator may delete only their own records; Owner may delete any. */
export function canDeleteRecord(role: Role, creatorId: string, actorId: string): boolean {
  return role === 'OWNER' || creatorId === actorId;
}

/** FR-075: activity log rows are written inside the same transaction as the change. */
export async function logActivity(
  tx: DbTransaction,
  entry: {
    projectId: string;
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    summary: string;
  },
): Promise<void> {
  await tx.activityLog.create({ data: entry });
}
