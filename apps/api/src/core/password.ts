import { argon2id, hash, verify } from 'argon2';
import { LIMITS } from '@researchflow/shared';

/** SEC-001: Argon2id with >=19 MiB memory, 2 iterations, parallelism 1. */
export const ARGON2_OPTIONS = {
  type: argon2id,
  memoryCost: LIMITS.auth.argon2MemoryKiB,
  timeCost: LIMITS.auth.argon2Iterations,
  parallelism: LIMITS.auth.argon2Parallelism,
} as const;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}

/** Constant-work comparison for unknown emails so login does not leak account existence. */
export const DUMMY_PASSWORD_HASH = await hashPassword('researchflow-timing-placeholder');
