import type { Pool } from 'pg';
import { isDatabaseReady } from '../../core/db.js';

export interface HealthStatus {
  status: 'ok';
  commit: string;
}

/** Routes → services → core db; no database access in /health. */
export interface HealthService {
  getHealth(): HealthStatus;
  checkReady(): Promise<boolean>;
}

export function createHealthService(pool: Pool, commit: string): HealthService {
  return {
    getHealth: () => ({ status: 'ok', commit }),
    checkReady: () => isDatabaseReady(pool),
  };
}
