import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { CookieOptions } from 'express';
import {
  generateSessionToken,
  SESSION_IDLE_MS,
  SESSION_RENEWAL_THROTTLE_MS,
  SESSION_TOTAL_MS,
  sessionCookieOptions,
} from '../src/core/session.js';
import { createAuthService } from '../src/modules/auth/service.js';
import { createUser } from './factories.js';
import { makeConfig, makeIntegrationApp, resetDatabase, WEB_HEADERS } from './helpers.js';

const DAY = 24 * 60 * 60 * 1000;

const { app, prisma, pool } = makeIntegrationApp();
const authService = createAuthService(prisma);

function cookieHeader(setCookie: unknown): string {
  const first = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (typeof first !== 'string') throw new Error('Expected a Set-Cookie header');
  return first;
}

function parseMaxAgeSeconds(setCookie: string): number {
  const match = setCookie.match(/Max-Age=(\d+)/i);
  if (!match) throw new Error(`Missing Max-Age in ${setCookie}`);
  return Number(match[1]);
}

async function seedSession(options: {
  email: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}) {
  const user = await createUser(prisma, { email: options.email });
  const { token, tokenHash } = generateSessionToken();
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash,
      createdAt: options.createdAt,
      lastSeenAt: options.lastSeenAt,
      expiresAt: options.expiresAt,
    },
  });
  return { token, session, userId: user.id };
}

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

describe('FR-004 sliding session cookie expiry', () => {
  it('renews both server idle expiry and browser cookie after the renewal threshold', async () => {
    const now = Date.now();
    const { token, session } = await seedSession({
      email: 'sliding@example.com',
      createdAt: new Date(now - 2 * DAY),
      lastSeenAt: new Date(now - SESSION_RENEWAL_THROTTLE_MS - 60_000),
      expiresAt: new Date(now + 5 * DAY),
    });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set({ ...WEB_HEADERS, Cookie: `rf_session=${token}` });
    expect(response.status).toBe(200);

    const setCookie = cookieHeader(response.headers['set-cookie']);
    expect(setCookie).toContain(`rf_session=${token}`);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/');
    expect(parseMaxAgeSeconds(setCookie)).toBeCloseTo(SESSION_IDLE_MS / 1000, -1);

    const updated = await prisma.session.findUniqueOrThrow({ where: { id: session.id } });
    expect(updated.expiresAt.getTime()).toBeGreaterThan(now + 6 * DAY);
    expect(updated.lastSeenAt.getTime()).toBeGreaterThan(now - 5_000);
    expect(updated.tokenHash).toBe(session.tokenHash);
  });

  it('does not refresh the cookie or write to the database within the renewal throttle', async () => {
    const now = Date.now();
    const recent = new Date(now - SESSION_RENEWAL_THROTTLE_MS / 2);
    const { token, session } = await seedSession({
      email: 'throttled@example.com',
      createdAt: new Date(now - DAY),
      lastSeenAt: recent,
      expiresAt: new Date(now + 6 * DAY),
    });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set({ ...WEB_HEADERS, Cookie: `rf_session=${token}` });
    expect(response.status).toBe(200);
    expect(response.headers['set-cookie']).toBeUndefined();

    const unchanged = await prisma.session.findUniqueOrThrow({ where: { id: session.id } });
    expect(unchanged.lastSeenAt.toISOString()).toBe(recent.toISOString());
    expect(unchanged.expiresAt.toISOString()).toBe(session.expiresAt.toISOString());
  });

  it('never exceeds the absolute 30-day expiry under continuous activity (controllable time)', async () => {
    const t0 = new Date('2026-01-01T00:00:00.000Z');
    const { token, session } = await seedSession({
      email: 'continuous@example.com',
      createdAt: t0,
      lastSeenAt: t0,
      expiresAt: new Date(t0.getTime() + SESSION_IDLE_MS),
    });

    const checkpoints = [6, 12, 18, 24, 29];
    for (const days of checkpoints) {
      const now = new Date(t0.getTime() + days * DAY);
      const resolved = await authService.resolveSession(token, now);
      expect(resolved).not.toBeNull();
      expect(resolved?.renewedCookieMaxAgeMs).toBeDefined();
      expect(resolved!.renewedCookieMaxAgeMs!).toBeLessThanOrEqual(SESSION_IDLE_MS);
      expect(resolved!.renewedCookieMaxAgeMs!).toBeLessThanOrEqual(
        t0.getTime() + SESSION_TOTAL_MS - now.getTime(),
      );
    }

    const nearDeadline = new Date(t0.getTime() + 29 * DAY + 23 * 60 * 60 * 1000);
    const final = await authService.resolveSession(token, nearDeadline);
    expect(final?.renewedCookieMaxAgeMs).toBe(60 * 60 * 1000); // one hour left

    const stored = await prisma.session.findUniqueOrThrow({ where: { id: session.id } });
    expect(stored.expiresAt.toISOString()).toBe(
      new Date(t0.getTime() + SESSION_TOTAL_MS).toISOString(),
    );

    // Even with a valid idle window, the absolute 30-day deadline ends the session.
    expect(
      await authService.resolveSession(token, new Date(t0.getTime() + SESSION_TOTAL_MS + 1000)),
    ).toBeNull();
    expect(await prisma.session.count({ where: { id: session.id } })).toBe(0);
  });

  it('caps the HTTP cookie Max-Age to the remaining absolute deadline', async () => {
    const now = Date.now();
    const remainingMs = 45 * 60 * 1000;
    const { token } = await seedSession({
      email: 'capped@example.com',
      createdAt: new Date(now + remainingMs - SESSION_TOTAL_MS),
      lastSeenAt: new Date(now - 2 * 60 * 1000),
      expiresAt: new Date(now + 6 * DAY),
    });

    const response = await request(app)
      .get('/api/v1/auth/me')
      .set({ ...WEB_HEADERS, Cookie: `rf_session=${token}` });
    expect(response.status).toBe(200);
    const setCookie = cookieHeader(response.headers['set-cookie']);
    expect(parseMaxAgeSeconds(setCookie)).toBeLessThanOrEqual(Math.ceil(remainingMs / 1000) + 2);
    expect(parseMaxAgeSeconds(setCookie)).toBeGreaterThan(remainingMs / 1000 - 5);
  });

  it('rejects idle-expired and absolutely expired sessions even when the browser still sends the cookie', async () => {
    const now = Date.now();
    const idle = await seedSession({
      email: 'idle@example.com',
      createdAt: new Date(now - 8 * DAY),
      lastSeenAt: new Date(now - 8 * DAY),
      expiresAt: new Date(now - 1000),
    });
    const absolute = await seedSession({
      email: 'absolute@example.com',
      createdAt: new Date(now - SESSION_TOTAL_MS - 1000),
      lastSeenAt: new Date(now - 60_000),
      expiresAt: new Date(now + 6 * DAY),
    });

    for (const { token, session } of [idle, absolute]) {
      const response = await request(app)
        .get('/api/v1/auth/me')
        .set({ ...WEB_HEADERS, Cookie: `rf_session=${token}` });
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHENTICATED');
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(await prisma.session.count({ where: { id: session.id } })).toBe(0);
    }
  });

  it('preserves Secure in production cookie options and supports a shortened maxAge', () => {
    const production = makeConfig({ nodeEnv: 'production', appOrigin: 'https://example.com' });
    const options: CookieOptions = sessionCookieOptions(production, 3_600_000);
    expect(options).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      maxAge: 3_600_000,
    });
  });
});
