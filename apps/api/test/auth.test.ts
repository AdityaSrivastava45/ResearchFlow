import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { authHeaders, makeIntegrationApp, resetDatabase } from './helpers.js';
import { loginAs } from './factories.js';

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

describe('TS-01 Authentication API (FR-001..007)', () => {
  it('AC-001 registers with hashed password and sets rf_session cookie', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada Lovelace', email: 'Ada@Example.com', password: 'LongEnoughPassword1' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      affiliation: null,
    });
    expect(response.headers['set-cookie'][0]).toMatch(/^rf_session=/);
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['set-cookie'][0]).toContain('SameSite=Lax');

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(user.passwordHash).not.toContain('LongEnoughPassword1');
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(1);
  });

  it('AC-001 duplicate email in any letter case returns 409 EMAIL_TAKEN', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'LongEnoughPassword1' });

    const response = await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada Two', email: 'ADA@EXAMPLE.COM', password: 'LongEnoughPassword1' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('AC-001 password under 10 or over 128 characters returns 422 VALIDATION_ERROR', async () => {
    const short = await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'short' });
    expect(short.status).toBe(422);
    expect(short.body.error.code).toBe('VALIDATION_ERROR');

    const long = await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'x'.repeat(129) });
    expect(long.status).toBe(422);
  });

  it('AC-002 login sets session cookie; wrong email and wrong password return identical 401', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'LongEnoughPassword1' });

    const ok = await request(app)
      .post('/api/v1/auth/login')
      .set(authHeaders())
      .send({ email: 'ADA@example.com', password: 'LongEnoughPassword1' });
    expect(ok.status).toBe(200);
    expect(ok.body.email).toBe('ada@example.com');
    expect(ok.headers['set-cookie'][0]).toMatch(/^rf_session=/);

    const wrongEmail = await request(app)
      .post('/api/v1/auth/login')
      .set(authHeaders())
      .send({ email: 'missing@example.com', password: 'LongEnoughPassword1' });
    const wrongPassword = await request(app)
      .post('/api/v1/auth/login')
      .set(authHeaders())
      .send({ email: 'ada@example.com', password: 'WrongPassword123' });

    expect(wrongEmail.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(wrongEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });

  it('AC-003 logout deletes the session and invalidates the old cookie', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'LongEnoughPassword1' });
    const cookie = await loginAs(app, 'ada@example.com', 'LongEnoughPassword1');

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set(authHeaders())
      .set('Cookie', cookie);
    expect(logout.status).toBe(204);

    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(me.status).toBe(401);
    expect(me.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('AC-004 expired idle session and 30-day total session are rejected with 401', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'LongEnoughPassword1' });
    await prisma.session.deleteMany();
    const idleCookie = await loginAs(app, 'ada@example.com', 'LongEnoughPassword1');
    const totalCookie = await loginAs(app, 'ada@example.com', 'LongEnoughPassword1');

    const sessions = await prisma.session.findMany({ orderBy: { createdAt: 'asc' } });
    expect(sessions).toHaveLength(2);
    await prisma.session.update({
      where: { id: sessions[0]!.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await prisma.session.update({
      where: { id: sessions[1]!.id },
      data: { createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) },
    });

    expect((await request(app).get('/api/v1/auth/me').set('Cookie', idleCookie)).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', totalCookie)).status).toBe(401);
  });

  it('AC-005 profile read/edit persists values and enforces optimistic version', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'LongEnoughPassword1' });
    const cookie = await loginAs(app, 'ada@example.com', 'LongEnoughPassword1');

    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ name: 'Ada', email: 'ada@example.com', version: 1 });

    const saved = await request(app)
      .patch('/api/v1/auth/me')
      .set(authHeaders())
      .set('Cookie', cookie)
      .send({ name: 'Ada Lovelace', affiliation: 'Analytical Engines Lab', version: 1 });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({
      name: 'Ada Lovelace',
      affiliation: 'Analytical Engines Lab',
      version: 2,
    });

    const stale = await request(app)
      .patch('/api/v1/auth/me')
      .set(authHeaders())
      .set('Cookie', cookie)
      .send({ name: 'Stale Name', version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('VERSION_CONFLICT');

    const reloaded = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(reloaded.body.name).toBe('Ada Lovelace');
  });

  it('AC-006 password change requires current password and revokes all other sessions', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'LongEnoughPassword1' });
    const currentCookie = await loginAs(app, 'ada@example.com', 'LongEnoughPassword1');
    const otherCookie = await loginAs(app, 'ada@example.com', 'LongEnoughPassword1');

    const wrongCurrent = await request(app)
      .post('/api/v1/auth/password')
      .set(authHeaders())
      .set('Cookie', currentCookie)
      .send({ currentPassword: 'NotThePassword1', newPassword: 'NewPassword123!' });
    expect(wrongCurrent.status).toBe(401);
    expect(wrongCurrent.body.error.code).toBe('INVALID_CREDENTIALS');

    const changed = await request(app)
      .post('/api/v1/auth/password')
      .set(authHeaders())
      .set('Cookie', currentCookie)
      .send({ currentPassword: 'LongEnoughPassword1', newPassword: 'NewPassword123!' });
    expect(changed.status).toBe(204);

    expect((await request(app).get('/api/v1/auth/me').set('Cookie', currentCookie)).status).toBe(
      200,
    );
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', otherCookie)).status).toBe(401);

    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .set(authHeaders())
      .send({ email: 'ada@example.com', password: 'LongEnoughPassword1' });
    expect(oldLogin.status).toBe(401);
    expect((await loginAs(app, 'ada@example.com', 'NewPassword123!')).length).toBeGreaterThan(0);
  });

  it('AC-007 operator reset service changes password and revokes all sessions (no HTTP route)', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .set(authHeaders())
      .send({ name: 'Ada', email: 'ada@example.com', password: 'LongEnoughPassword1' });
    const cookie = await loginAs(app, 'ada@example.com', 'LongEnoughPassword1');

    const { createAuthService } = await import('../src/modules/auth/service.js');
    await createAuthService(prisma).operatorResetPassword('ada@example.com', 'TempPassword123!');

    expect((await request(app).get('/api/v1/auth/me').set('Cookie', cookie)).status).toBe(401);
    expect((await loginAs(app, 'ada@example.com', 'TempPassword123!')).length).toBeGreaterThan(0);
    expect(
      (await request(app).post('/api/v1/auth/reset-password').set(authHeaders()).send({})).status,
    ).toBe(404);
  });

  it('SEC-004 rate limits login to 10 attempts per 15 minutes', async () => {
    const ip = '203.0.113.99';
    for (let i = 0; i < 10; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .set(authHeaders(ip))
        .send({ email: 'nobody@example.com', password: 'WrongPassword1' });
      expect(res.status).toBe(401);
    }
    const limited = await request(app)
      .post('/api/v1/auth/login')
      .set(authHeaders(ip))
      .send({ email: 'nobody@example.com', password: 'WrongPassword1' });
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });
});
