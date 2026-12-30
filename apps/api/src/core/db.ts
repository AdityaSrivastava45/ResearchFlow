import { Pool } from 'pg';
import type { AppConfig } from './config.js';

/** Sprint 1 readiness connection; T-201 attaches Prisma 7's PrismaPg adapter to this URL. */
export function createPool(config: AppConfig): Pool {
  return new Pool({
    connectionString: config.databaseUrl,
    connectionTimeoutMillis: 2000,
    max: 10,
  });
}

/** Parameterised readiness query (API-081). */
export async function isDatabaseReady(pool: Pool): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
