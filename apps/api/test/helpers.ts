import type { Pool } from 'pg';
import { createApp, type ResearchFlowApp } from '../src/app.js';
import { loadConfig, type AppConfig } from '../src/core/config.js';
import type { DbClient } from '../src/core/db.js';

export function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    ...loadConfig({
      NODE_ENV: 'test',
      PORT: '3000',
      APP_ORIGIN: 'http://localhost:5173',
      DATABASE_URL:
        process.env.DATABASE_URL ??
        'postgresql://researchflow:researchflow_local@127.0.0.1:5432/researchflow',
      DIRECT_URL:
        process.env.DIRECT_URL ??
        'postgresql://researchflow:researchflow_local@127.0.0.1:5432/researchflow',
      S3_ENDPOINT: 'http://localhost:9000',
      S3_REGION: 'us-east-1',
      S3_BUCKET: 'researchflow',
      S3_ACCESS_KEY_ID: 'localdevaccess',
      S3_SECRET_ACCESS_KEY: 'localdevsecret',
      LOG_LEVEL: process.env.LOG_LEVEL ?? 'silent',
      COMMIT_SHA: 'test-commit',
    }),
    ...overrides,
  };
}

export function makeFakePool(queryImpl: () => Promise<unknown>): Pool {
  return { query: queryImpl } as unknown as Pool;
}

export function makeTestApp(pool: Pool, config = makeConfig()) {
  return createApp({ config, pool });
}

/** Uses the real PostgreSQL connection from DATABASE_URL for integration tests. */
export type IntegrationApp = ResearchFlowApp;

export function makeIntegrationApp(): IntegrationApp {
  // Tests simulate distinct client IPs so auth rate limits stay isolated per test.
  return createApp({ config: makeConfig({ trustProxy: '1' }) });
}

let ipCounter = 0;
export function nextClientIp(): string {
  ipCounter += 1;
  return `10.0.${Math.floor(ipCounter / 250) % 250}.${(ipCounter % 250) + 1}`;
}

export function authHeaders(ip = nextClientIp()) {
  return { ...WEB_HEADERS, 'X-Forwarded-For': ip };
}

/** Deletes all core rows in FK-safe order between integration tests. */
export async function resetDatabase(prisma: DbClient): Promise<void> {
  await prisma.activityLog.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.session.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
}

export const WEB_HEADERS = {
  'X-RF-Client': 'web',
  Origin: 'http://localhost:5173',
} as const;

export function cookieOf(response: { headers: Record<string, unknown> }): string {
  const setCookie = response.headers['set-cookie'];
  const first = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (typeof first !== 'string') throw new Error('Expected a Set-Cookie header');
  return first.split(';')[0] ?? '';
}
