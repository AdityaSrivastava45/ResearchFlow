import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeIntegrationApp, resetDatabase, WEB_HEADERS } from './helpers.js';
import { createProjectWithMembers, createUser, loginAs } from './factories.js';

const { app, prisma, pool } = makeIntegrationApp();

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

describe('TS-02 Research Projects API (FR-010..015)', () => {
  it('AC-010 creates project, Owner membership and activity in one transaction', async () => {
    const cookie = await loginAs(app, 'owner@example.com', 'LongEnoughPassword1').catch(
      async () => {
        await request(app)
          .post('/api/v1/auth/register')
          .set(WEB_HEADERS)
          .send({ name: 'Ada', email: 'owner@example.com', password: 'LongEnoughPassword1' });
        return loginAs(app, 'owner@example.com', 'LongEnoughPassword1');
      },
    );

    const response = await request(app)
      .post('/api/v1/projects')
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({
        title: 'Vision Transformer Study',
        description: 'Comparing attention variants',
        researchArea: 'Computer Vision',
        startDate: '2026-01-01',
        targetDate: '2026-06-30',
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      title: 'Vision Transformer Study',
      status: 'ACTIVE',
      myRole: 'OWNER',
      version: 1,
      startDate: '2026-01-01',
      targetDate: '2026-06-30',
    });
    const members = await prisma.projectMember.findMany({ where: { projectId: response.body.id } });
    expect(members).toHaveLength(1);
    expect(members[0]?.role).toBe('OWNER');
    const activity = await prisma.activityLog.findMany({ where: { projectId: response.body.id } });
    expect(activity).toHaveLength(1);
    expect(activity[0]?.action).toBe('PROJECT_CREATED');
  });

  it('AC-010 rejects short titles and target date before start date', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const cookie = await loginAs(app, 'owner@example.com');
    expect(owner.id).toBeTruthy();

    const shortTitle = await request(app)
      .post('/api/v1/projects')
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ title: 'ab' });
    expect(shortTitle.status).toBe(422);

    const badDates = await request(app)
      .post('/api/v1/projects')
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ title: 'Valid Project Title', startDate: '2026-06-01', targetDate: '2026-05-01' });
    expect(badDates.status).toBe(422);
  });

  it('AC-011 lists only memberships with role badge, search and status filter', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const viewer = await createUser(prisma, { email: 'viewer@example.com' });
    const outsider = await createUser(prisma, { email: 'outsider@example.com' });
    await createProjectWithMembers(prisma, {
      ownerId: owner.id,
      viewerId: viewer.id,
      title: 'Alpha Study',
    });
    await createProjectWithMembers(prisma, {
      ownerId: owner.id,
      title: 'Beta Archive',
      status: 'ARCHIVED',
    });
    await createProjectWithMembers(prisma, { ownerId: outsider.id, title: 'Secret Other Project' });

    const ownerList = await request(app)
      .get('/api/v1/projects')
      .set('Cookie', await loginAs(app, 'owner@example.com'));
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.total).toBe(2);
    expect(ownerList.body.items.map((p: { title: string }) => p.title).sort()).toEqual([
      'Alpha Study',
      'Beta Archive',
    ]);

    const viewerList = await request(app)
      .get('/api/v1/projects')
      .set('Cookie', await loginAs(app, 'viewer@example.com'));
    expect(viewerList.body.total).toBe(1);
    expect(viewerList.body.items[0]).toMatchObject({ title: 'Alpha Study', myRole: 'VIEWER' });

    const search = await request(app)
      .get('/api/v1/projects?q=alpha')
      .set('Cookie', await loginAs(app, 'owner@example.com'));
    expect(search.body.items).toHaveLength(1);

    const archived = await request(app)
      .get('/api/v1/projects?status=ARCHIVED')
      .set('Cookie', await loginAs(app, 'owner@example.com'));
    expect(archived.body.items).toHaveLength(1);
    expect(archived.body.items[0].status).toBe('ARCHIVED');
  });

  it('AC-012 overview returns counts and 10 latest activity items', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const project = await createProjectWithMembers(prisma, { ownerId: owner.id });
    for (let i = 0; i < 12; i += 1) {
      await prisma.activityLog.create({
        data: {
          projectId: project.id,
          actorId: owner.id,
          action: 'PROJECT_UPDATED',
          entityType: 'PROJECT',
          entityId: project.id,
          summary: `Update ${i}`,
        },
      });
    }

    const overview = await request(app)
      .get(`/api/v1/projects/${project.id}`)
      .set('Cookie', await loginAs(app, 'owner@example.com'));
    expect(overview.status).toBe(200);
    expect(overview.body.counts).toEqual({ papers: 0, datasets: 0, experiments: 0, openTasks: 0 });

    const activity = await request(app)
      .get(`/api/v1/projects/${project.id}/activity?pageSize=10`)
      .set('Cookie', await loginAs(app, 'owner@example.com'));
    expect(activity.status).toBe(200);
    expect(activity.body.items).toHaveLength(10);
    expect(activity.body.total).toBe(12);
  });

  it('AC-013 owner edits project with version conflict detection', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const project = await createProjectWithMembers(prisma, { ownerId: owner.id });
    const cookie = await loginAs(app, 'owner@example.com');

    const updated = await request(app)
      .patch(`/api/v1/projects/${project.id}`)
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ title: 'Renamed Research Project', version: 1 });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ title: 'Renamed Research Project', version: 2 });

    const stale = await request(app)
      .patch(`/api/v1/projects/${project.id}`)
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ title: 'Stale Update', version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('VERSION_CONFLICT');
  });

  it('AC-014 archiving blocks content writes but Owner can unarchive', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const project = await createProjectWithMembers(prisma, { ownerId: owner.id });
    const cookie = await loginAs(app, 'owner@example.com');

    const archived = await request(app)
      .patch(`/api/v1/projects/${project.id}`)
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ status: 'ARCHIVED', version: 1 });
    expect(archived.status).toBe(200);
    expect(archived.body.status).toBe('ARCHIVED');

    const blocked = await request(app)
      .patch(`/api/v1/projects/${project.id}`)
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ title: 'Cannot edit while archived', version: 2 });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('PROJECT_ARCHIVED');

    const unarchived = await request(app)
      .patch(`/api/v1/projects/${project.id}`)
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ status: 'ACTIVE', version: 2 });
    expect(unarchived.status).toBe(200);
    expect(unarchived.body.status).toBe('ACTIVE');
  });

  it('AC-015 delete requires exact title confirmation and cascades child rows', async () => {
    const owner = await createUser(prisma, { email: 'owner@example.com' });
    const project = await createProjectWithMembers(prisma, {
      ownerId: owner.id,
      title: 'Exact Title',
    });
    const cookie = await loginAs(app, 'owner@example.com');

    const wrong = await request(app)
      .delete(`/api/v1/projects/${project.id}`)
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ confirmTitle: 'exact title' });
    expect(wrong.status).toBe(422);

    const deleted = await request(app)
      .delete(`/api/v1/projects/${project.id}`)
      .set(WEB_HEADERS)
      .set('Cookie', cookie)
      .send({ confirmTitle: 'Exact Title' });
    expect(deleted.status).toBe(204);
    expect(await prisma.project.count({ where: { id: project.id } })).toBe(0);
    expect(await prisma.projectMember.count({ where: { projectId: project.id } })).toBe(0);
  });
});
