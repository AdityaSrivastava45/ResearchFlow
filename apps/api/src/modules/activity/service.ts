import type { Activity } from '@researchflow/shared';
import type { DbClient } from '../../core/db.js';

function toActivity(row: {
  id: string;
  actor: { id: string; name: string };
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: Date;
}): Activity {
  return {
    id: row.id,
    actor: { id: row.actor.id, name: row.actor.name },
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listActivity(
  prisma: DbClient,
  projectId: string,
  page: number,
  pageSize: number,
): Promise<{ items: Activity[]; page: number; pageSize: number; total: number }> {
  const total = await prisma.activityLog.count({ where: { projectId } });
  const rows = await prisma.activityLog.findMany({
    where: { projectId },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  return { items: rows.map(toActivity), page, pageSize, total };
}
