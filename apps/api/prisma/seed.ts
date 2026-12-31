/**
 * T-207 repeatable development seed. Never run against production.
 * Credentials are local-development placeholders documented in README.md.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadConfig } from '../src/core/config.js';
import { createPool, createPrismaClient } from '../src/core/db.js';
import { hashPassword } from '../src/core/password.js';

for (const candidate of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')]) {
  if (existsSync(candidate)) {
    process.loadEnvFile(candidate);
    break;
  }
}

if (process.env.NODE_ENV === 'production') {
  throw new Error('Demo seed is forbidden in production');
}

const DEMO_USERS = [
  { email: 'owner@researchflow.local', name: 'Ada Owner', password: 'ResearchFlow1!' },
  {
    email: 'collaborator@researchflow.local',
    name: 'Ben Collaborator',
    password: 'ResearchFlow2!',
  },
  { email: 'viewer@researchflow.local', name: 'Cara Viewer', password: 'ResearchFlow3!' },
  { email: 'nonmember@researchflow.local', name: 'Dan Non-member', password: 'ResearchFlow4!' },
] as const;

const DEMO_PROJECT_TITLE = 'Neural Architecture Search Review';

async function main(): Promise<void> {
  const config = loadConfig();
  const pool = createPool(config);
  const prisma = createPrismaClient(pool);

  try {
    const users = new Map<string, string>();
    for (const user of DEMO_USERS) {
      const passwordHash = await hashPassword(user.password);
      const row = await prisma.user.upsert({
        where: { email: user.email },
        update: { name: user.name, isActive: true, updatedAt: new Date() },
        create: {
          name: user.name,
          email: user.email,
          passwordHash,
          affiliation: 'ResearchFlow Local Demo',
          updatedAt: new Date(),
        },
      });
      users.set(user.email, row.id);
    }

    const ownerId = users.get('owner@researchflow.local');
    const collaboratorId = users.get('collaborator@researchflow.local');
    const viewerId = users.get('viewer@researchflow.local');
    if (!ownerId || !collaboratorId || !viewerId) {
      throw new Error('Seed user map is incomplete');
    }

    const existing = await prisma.project.findFirst({
      where: { title: DEMO_PROJECT_TITLE, createdBy: ownerId },
    });
    const project =
      existing ??
      (await prisma.project.create({
        data: {
          title: DEMO_PROJECT_TITLE,
          description: 'Demo workspace for literature, datasets and experiments.',
          researchArea: 'Machine Learning',
          startDate: new Date('2026-01-01T00:00:00.000Z'),
          targetDate: new Date('2026-12-31T00:00:00.000Z'),
          createdBy: ownerId,
          updatedAt: new Date(),
        },
      }));

    const memberships: Array<[string, 'OWNER' | 'COLLABORATOR' | 'VIEWER']> = [
      [ownerId, 'OWNER'],
      [collaboratorId, 'COLLABORATOR'],
      [viewerId, 'VIEWER'],
    ];
    for (const [userId, role] of memberships) {
      await prisma.projectMember.upsert({
        where: { projectId_userId: { projectId: project.id, userId } },
        update: { role },
        create: { projectId: project.id, userId, role },
      });
    }

    const summary = 'Seeded demonstration project';
    const hasLog = await prisma.activityLog.findFirst({
      where: { projectId: project.id, summary },
    });
    if (!hasLog) {
      await prisma.activityLog.create({
        data: {
          projectId: project.id,
          actorId: ownerId,
          action: 'PROJECT_CREATED',
          entityType: 'PROJECT',
          entityId: project.id,
          summary,
        },
      });
    }

    process.stdout.write(
      `Seed complete: 4 demo users and project "${project.title}" (id ${project.id}).\n`,
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

await main();
