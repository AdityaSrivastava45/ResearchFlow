import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { PrismaClient } from '../generated/prisma/client.js';
import type { AppConfig } from './config.js';

/** Prisma 7 driver adapter over the shared pg pool (D-04). */
export function createPool(config: AppConfig): Pool {
  return new Pool({
    connectionString: config.databaseUrl,
    connectionTimeoutMillis: 2000,
    max: config.databasePoolMax ?? 10,
  });
}

export function createPrismaClient(pool: Pool) {
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

export type DbClient = ReturnType<typeof createPrismaClient>;
export type DbTransaction = Parameters<Parameters<DbClient['$transaction']>[0]>[0];

/** Parameterised readiness query (API-081). */
export async function isDatabaseReady(pool: Pool): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
