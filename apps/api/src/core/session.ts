import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions } from 'express';
import { LIMITS } from '@researchflow/shared';
import type { AppConfig } from './config.js';

export const SESSION_COOKIE = 'rf_session';

/** SEC-002: 32 random bytes; only the SHA-256 hex digest is stored. */
export function generateSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(LIMITS.auth.tokenBytes).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  return { token, tokenHash };
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function sessionCookieOptions(config: AppConfig): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    path: '/',
    maxAge: LIMITS.auth.sessionIdleDays * 24 * 60 * 60 * 1000,
  };
}

export function sessionExpiry(now = new Date()): { lastSeenAt: Date; expiresAt: Date } {
  const idleMs = LIMITS.auth.sessionIdleDays * 24 * 60 * 60 * 1000;
  return { lastSeenAt: now, expiresAt: new Date(now.getTime() + idleMs) };
}

export function totalExpiryLimit(now = new Date()): Date {
  const totalMs = LIMITS.auth.sessionTotalDays * 24 * 60 * 60 * 1000;
  return new Date(now.getTime() - totalMs);
}
