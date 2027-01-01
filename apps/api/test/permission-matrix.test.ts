import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeIntegrationApp, resetDatabase, WEB_HEADERS } from './helpers.js';
import { createProjectWithMembers, createUser, loginAs } from './factories.js';

const { app, prisma, pool } = makeIntegrationApp();

type Actor = 'anonymous' | 'nonMember' | 'viewer' | 'collaborator' | 'owner';
const ACTORS: Actor[] = ['anonymous', 'nonMember', 'viewer', 'collaborator', 'owner'];
const STATUSES = ['ACTIVE', 'ARCHIVED'] as const;

let cookies: Record<Exclude<Actor, 'anonymous'>, string>;
let activeProjectId: string;
let archivedProjectId: string;

function projectIdFor(status: (typeof STATUSES)[number]): string {
  return status === 'ACTIVE' ? activeProjectId : archivedProjectId;
}

function headersFor(actor: Actor) {
  return {
    ...WEB_HEADERS,
    ...(actor === 'anonymous' ? {} : { Cookie: cookies[actor] }),
  };
}

beforeAll(async () => {
  await resetDatabase(prisma);
  const owner = await createUser(prisma, { email: 'owner@example.com' });
  const collaborator = await createUser(prisma, { email: 'collaborator@example.com' });
  const viewer = await createUser(prisma, { email: 'viewer@example.com' });
  await createUser(prisma, { email: 'nonmember@example.com' });

  const active = await createProjectWithMembers(prisma, {
    title: 'Active Matrix Project',
    ownerId: owner.id,
    collaboratorId: collaborator.id,
    viewerId: viewer.id,
  });
  const archived = await createProjectWithMembers(prisma, {
    title: 'Archived Matrix Project',
    status: 'ARCHIVED',
    ownerId: owner.id,
    collaboratorId: collaborator.id,
    viewerId: viewer.id,
  });
  activeProjectId = active.id;
  archivedProjectId = archived.id;

  cookies = {
    owner: await loginAs(app, 'owner@example.com'),
    collaborator: await loginAs(app, 'collaborator@example.com'),
    viewer: await loginAs(app, 'viewer@example.com'),
    nonMember: await loginAs(app, 'nonmember@example.com'),
  };
});

afterAll(async () => {
  await prisma.$disconnect();
  await pool.end();
});

/** PRD §3 permission matrix for every Sprint 2 route × actor × project status. */
describe('TS-08 Sprint 2 permission matrix', () => {
  for (const status of STATUSES) {
    describe.each(ACTORS)(`%s on ${status} project`, (actor) => {
      const expectedRead = actor === 'anonymous' ? 401 : actor === 'nonMember' ? 404 : 200;
      const expectedWrite = actor === 'anonymous' ? 401 : actor === 'nonMember' ? 404 : 403;

      it(`AC-074 GET /projects/:pid returns ${expectedRead}`, async () => {
        const res = await request(app)
          .get(`/api/v1/projects/${projectIdFor(status)}`)
          .set(headersFor(actor));
        expect(res.status).toBe(expectedRead);
        if (actor === 'nonMember') expect(res.body.error.code).toBe('NOT_FOUND');
      });

      it(`AC-074 GET /projects/:pid/activity returns ${expectedRead}`, async () => {
        const res = await request(app)
          .get(`/api/v1/projects/${projectIdFor(status)}/activity`)
          .set(headersFor(actor));
        expect(res.status).toBe(expectedRead);
      });

      it(`AC-074 PATCH /projects/:pid enforces role and archive guard`, async () => {
        const res = await request(app)
          .patch(`/api/v1/projects/${projectIdFor(status)}`)
          .set(headersFor(actor))
          .send({ title: 'Matrix Updated Title', version: 1 });
        if (actor === 'anonymous' || actor === 'nonMember') {
          expect(res.status).toBe(expectedRead);
        } else if (actor !== 'owner') {
          expect(res.status).toBe(403);
        } else if (status === 'ARCHIVED') {
          expect(res.status).toBe(409);
          expect(res.body.error.code).toBe('PROJECT_ARCHIVED');
        } else {
          expect(res.status).toBe(200);
        }
      });

      it(`AC-074 DELETE /projects/:pid enforces Owner role`, async () => {
        const current = await prisma.project.findUniqueOrThrow({
          where: { id: projectIdFor(status) },
        });
        const res = await request(app)
          .delete(`/api/v1/projects/${current.id}`)
          .set(headersFor(actor))
          .send({ confirmTitle: current.title });
        if (actor === 'owner') {
          expect(res.status).toBe(204);
        } else if (actor === 'anonymous' || actor === 'nonMember') {
          expect(res.status).toBe(expectedRead);
        } else {
          expect(res.status).toBe(expectedWrite);
        }
      });
    });
  }

  it('AC-074 GET/POST /projects allow any authenticated user and deny anonymous', async () => {
    expect((await request(app).get('/api/v1/projects').set(WEB_HEADERS)).status).toBe(401);
    expect(
      (await request(app).get('/api/v1/projects').set({ Cookie: cookies.nonMember })).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .post('/api/v1/projects')
          .set({ ...WEB_HEADERS, Cookie: cookies.nonMember })
          .send({ title: 'Created by Non-member' })
      ).status,
    ).toBe(201);
  });

  it('AC-074 cross-project access to foreign resources returns 404', async () => {
    const otherOwner = await createUser(prisma, { email: 'other@example.com' });
    const foreign = await createProjectWithMembers(prisma, {
      ownerId: otherOwner.id,
      title: 'Foreign Project',
    });
    const ownerCookie = cookies.owner;

    expect(
      (await request(app).get(`/api/v1/projects/${foreign.id}`).set('Cookie', ownerCookie)).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .patch(`/api/v1/projects/${foreign.id}`)
          .set({ ...WEB_HEADERS, Cookie: ownerCookie })
          .send({ title: 'Hijacked', version: 1 })
      ).status,
    ).toBe(404);
    expect(
      (await request(app).get(`/api/v1/projects/${foreign.id}/activity`).set('Cookie', ownerCookie))
        .status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/v1/projects/${foreign.id}`)
          .set({ ...WEB_HEADERS, Cookie: ownerCookie })
          .send({ confirmTitle: 'Foreign Project' })
      ).status,
    ).toBe(404);
  });

  it('AC-072 removed member loses access on the next request', async () => {
    await resetDatabase(prisma);
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const viewer = await createUser(prisma, { email: 'viewer@example.com' });
    const project = await createProjectWithMembers(prisma, {
      ownerId: owner.id,
      viewerId: viewer.id,
    });
    const viewerCookie = await loginAs(app, 'viewer@example.com');
    expect(
      (await request(app).get(`/api/v1/projects/${project.id}`).set('Cookie', viewerCookie)).status,
    ).toBe(200);

    await prisma.projectMember.delete({
      where: { projectId_userId: { projectId: project.id, userId: viewer.id } },
    });
    const afterRemoval = await request(app)
      .get(`/api/v1/projects/${project.id}`)
      .set('Cookie', viewerCookie);
    expect(afterRemoval.status).toBe(404);
    expect(afterRemoval.body.error.code).toBe('NOT_FOUND');
  });
});
