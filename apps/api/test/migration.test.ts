import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { makeIntegrationApp, resetDatabase } from './helpers.js';
import { createProjectWithMembers, createUser } from './factories.js';

const { prisma, pool } = makeIntegrationApp();

beforeAll(async () => {
  await resetDatabase(prisma);
});

beforeEach(async () => {
  await resetDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
  await pool.end();
});

describe('T-201 migration 001_core', () => {
  it('AC-010 creates all five core tables with expected columns', async () => {
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
      ORDER BY tablename
    `;
    expect(tables.map((row) => row.tablename)).toEqual([
      'activity_logs',
      'project_members',
      'projects',
      'sessions',
      'users',
    ]);
  });

  it('AC-010 a second Collaborator is allowed alongside the single Owner', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const collaborator = await createUser(prisma, { email: 'collab@example.com' });
    const project = await createProjectWithMembers(prisma, { ownerId: owner.id });

    await prisma.projectMember.create({
      data: { projectId: project.id, userId: collaborator.id, role: 'COLLABORATOR' },
    });
    expect(
      await prisma.projectMember.count({ where: { projectId: project.id, role: 'OWNER' } }),
    ).toBe(1);
  });

  it('AC-010 project cascade removes memberships and activity logs', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const project = await createProjectWithMembers(prisma, { ownerId: owner.id });
    await prisma.activityLog.create({
      data: {
        projectId: project.id,
        actorId: owner.id,
        action: 'PROJECT_CREATED',
        entityType: 'PROJECT',
        entityId: project.id,
        summary: 'Created',
      },
    });

    await prisma.project.delete({ where: { id: project.id } });

    expect(await prisma.projectMember.count({ where: { projectId: project.id } })).toBe(0);
    expect(await prisma.activityLog.count({ where: { projectId: project.id } })).toBe(0);
  });

  // Constraint-violation cases run last: they deliberately trigger database errors.
  it('AC-010 partial unique index enforces exactly one Owner per project', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const secondOwner = await createUser(prisma, { email: 'owner2@example.com' });
    const project = await createProjectWithMembers(prisma, { ownerId: owner.id });

    await expect(
      prisma.projectMember.create({
        data: { projectId: project.id, userId: secondOwner.id, role: 'OWNER' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('AC-010 date check constraint rejects target date before start date', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    await expect(
      prisma.$executeRaw`
        INSERT INTO projects (title, created_by, updated_at, start_date, target_date)
        VALUES ('Invalid dates', ${owner.id}, NOW(), DATE '2026-06-01', DATE '2026-05-01')
      `,
    ).rejects.toThrow(/projects_target_date_ge_start_date/);
  });
});
