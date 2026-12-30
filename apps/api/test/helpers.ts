import type { Pool } from 'pg';
import { createApp } from '../src/app.js';
import { loadConfig, type AppConfig } from '../src/core/config.js';

export function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    ...loadConfig({
      NODE_ENV: 'test',
      PORT: '3000',
      APP_ORIGIN: 'http://localhost:5173',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/researchflow',
      DIRECT_URL: 'postgresql://user:pass@localhost:5432/researchflow',
      S3_ENDPOINT: 'http://localhost:9000',
      S3_REGION: 'auto',
      S3_BUCKET: 'researchflow',
      S3_ACCESS_KEY_ID: 'localdevaccess',
      S3_SECRET_ACCESS_KEY: 'localdevsecret',
      LOG_LEVEL: 'silent',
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

export const WEB_HEADERS = {
  'X-RF-Client': 'web',
  Origin: 'http://localhost:5173',
} as const;
