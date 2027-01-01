import type { Express } from 'express';
import request from 'supertest';
import type { DbClient } from '../src/core/db.js';
import { hashPassword } from '../src/core/password.js';
import { nextClientIp } from './helpers.js';

export async function createUser(
  prisma: DbClient,
  options: { email: string; name?: string; password?: string } = { email: 'owner@example.com' },
) {
  const passwordHash = await hashPassword(options.password ?? 'TestPassword1!');
  return prisma.user.create({
    data: {
      email: options.email.toLowerCase(),
      name: options.name ?? 'Test User',
      passwordHash,
      affiliation: 'Test Lab',
      updatedAt: new Date(),
    },
  });
}

export async function createProjectWithMembers(
  prisma: DbClient,
  options: {
    title?: string;
    status?: 'ACTIVE' | 'ARCHIVED';
    ownerId: string;
    collaboratorId?: string;
    viewerId?: string;
  },
) {
  const project = await prisma.project.create({
    data: {
      title: options.title ?? 'Test Research Project',
      status: options.status ?? 'ACTIVE',
      createdBy: options.ownerId,
      updatedAt: new Date(),
    },
  });
  await prisma.projectMember.createMany({
    data: [
      { projectId: project.id, userId: options.ownerId, role: 'OWNER' },
      ...(options.collaboratorId
        ? [{ projectId: project.id, userId: options.collaboratorId, role: 'COLLABORATOR' as const }]
        : []),
      ...(options.viewerId
        ? [{ projectId: project.id, userId: options.viewerId, role: 'VIEWER' as const }]
        : []),
    ],
  });
  return project;
}

/** Logs in through the HTTP API and returns the rf_session cookie value. */
export async function loginAs(
  app: Express,
  email: string,
  password = 'TestPassword1!',
  ip = nextClientIp(),
): Promise<string> {
  const response = await request(app)
    .post('/api/v1/auth/login')
    .set({ 'X-RF-Client': 'web', Origin: 'http://localhost:5173', 'X-Forwarded-For': ip })
    .send({ email, password });
  if (response.status !== 200) {
    throw new Error(
      `loginAs failed for ${email}: ${response.status} ${JSON.stringify(response.body)}`,
    );
  }
  const setCookie = response.headers['set-cookie'];
  const first = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (typeof first !== 'string') throw new Error('Missing Set-Cookie header');
  return first.split(';')[0] ?? '';
}
