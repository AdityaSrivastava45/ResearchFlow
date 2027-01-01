import type {
  DeleteProjectIn,
  Project,
  ProjectCounts,
  ProjectIn,
  ProjectPatch,
  ProjectStatus,
  Role,
} from '@researchflow/shared';
import type { DbClient } from '../../core/db.js';
import { AppError } from '../../core/errors.js';
import { logActivity } from '../members/policy.js';

interface ProjectRow {
  id: string;
  title: string;
  description: string | null;
  researchArea: string | null;
  status: ProjectStatus;
  startDate: Date | null;
  targetDate: Date | null;
  nextExperimentSeq: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

function toDateInput(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function toDateString(value: Date | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

function toProject(row: ProjectRow, myRole: Role, counts?: ProjectCounts): Project {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    researchArea: row.researchArea,
    status: row.status,
    startDate: toDateString(row.startDate),
    targetDate: toDateString(row.targetDate),
    myRole,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(counts ? { counts } : {}),
  };
}

export interface ProjectService {
  list(
    userId: string,
    q: string | undefined,
    status: ProjectStatus | undefined,
    page: number,
    pageSize: number,
  ): Promise<{
    items: Project[];
    page: number;
    pageSize: number;
    total: number;
  }>;
  create(userId: string, input: ProjectIn): Promise<Project>;
  get(projectId: string, role: Role): Promise<Project>;
  update(projectId: string, actorId: string, input: ProjectPatch): Promise<Project>;
  delete(projectId: string, actorId: string, input: DeleteProjectIn): Promise<void>;
}

export function createProjectService(prisma: DbClient): ProjectService {
  return {
    async list(userId, q, status, page, pageSize) {
      const where = {
        members: { some: { userId } },
        ...(status ? { status } : {}),
        ...(q ? { title: { contains: q, mode: 'insensitive' as const } } : {}),
      };
      const total = await prisma.project.count({ where });
      const rows = await prisma.project.findMany({
        where,
        include: { members: { where: { userId }, select: { role: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      return {
        items: rows.map((row) => {
          const role = row.members[0]?.role ?? 'VIEWER';
          return toProject(row, role);
        }),
        page,
        pageSize,
        total,
      };
    },

    async create(userId, input) {
      const project = await prisma.$transaction(async (tx) => {
        const created = await tx.project.create({
          data: {
            title: input.title,
            description: input.description ?? null,
            researchArea: input.researchArea ?? null,
            startDate: input.startDate ? toDateInput(input.startDate) : null,
            targetDate: input.targetDate ? toDateInput(input.targetDate) : null,
            createdBy: userId,
            updatedAt: new Date(),
          },
        });
        await tx.projectMember.create({
          data: { projectId: created.id, userId, role: 'OWNER' },
        });
        await logActivity(tx, {
          projectId: created.id,
          actorId: userId,
          action: 'PROJECT_CREATED',
          entityType: 'PROJECT',
          entityId: created.id,
          summary: `Created project "${created.title}"`,
        });
        return created;
      });
      return toProject(project, 'OWNER');
    },

    async get(projectId, role) {
      const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
      // M3–M6 tables arrive in Sprints 3–4; counts are accurate for existing schema.
      const counts: ProjectCounts = {
        papers: 0,
        datasets: 0,
        experiments: 0,
        openTasks: 0,
      };
      return toProject(project, role, counts);
    },

    async update(projectId, actorId, input) {
      const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
      const isUnarchiveOnly =
        project.status === 'ARCHIVED' &&
        input.status === 'ACTIVE' &&
        Object.keys(input).every((key) => key === 'status' || key === 'version');

      if (project.status === 'ARCHIVED' && !isUnarchiveOnly) {
        throw new AppError(409, 'PROJECT_ARCHIVED', 'Unarchive the project before editing it');
      }

      const nextStartDate =
        input.startDate === undefined
          ? project.startDate
          : input.startDate === null
            ? null
            : toDateInput(input.startDate);
      const nextTargetDate =
        input.targetDate === undefined
          ? project.targetDate
          : input.targetDate === null
            ? null
            : toDateInput(input.targetDate);
      if (nextStartDate && nextTargetDate && nextTargetDate < nextStartDate) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Invalid input', [
          { field: 'targetDate', message: 'Target date must not be before start date' },
        ]);
      }

      const data = {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.researchArea !== undefined ? { researchArea: input.researchArea } : {}),
        ...(input.startDate !== undefined ? { startDate: nextStartDate } : {}),
        ...(input.targetDate !== undefined ? { targetDate: nextTargetDate } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        version: { increment: 1 },
        updatedAt: new Date(),
      };

      const updated = await prisma.$transaction(async (tx) => {
        const result = await tx.project.updateMany({
          where: { id: projectId, version: input.version },
          data,
        });
        if (result.count === 0) {
          throw new AppError(409, 'VERSION_CONFLICT', 'Project was updated elsewhere');
        }
        await logActivity(tx, {
          projectId,
          actorId,
          action: isUnarchiveOnly
            ? 'PROJECT_UNARCHIVED'
            : input.status === 'ARCHIVED'
              ? 'PROJECT_ARCHIVED'
              : 'PROJECT_UPDATED',
          entityType: 'PROJECT',
          entityId: projectId,
          summary: isUnarchiveOnly
            ? 'Unarchived the project'
            : input.status === 'ARCHIVED'
              ? 'Archived the project'
              : 'Updated project details',
        });
        return tx.project.findUniqueOrThrow({ where: { id: projectId } });
      });
      return toProject(updated, 'OWNER');
    },

    async delete(projectId, _actorId, input) {
      const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
      if (input.confirmTitle !== project.title) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Invalid input', [
          { field: 'confirmTitle', message: 'Confirmation title does not match' },
        ]);
      }
      await prisma.project.delete({ where: { id: projectId } });
    },
  };
}
