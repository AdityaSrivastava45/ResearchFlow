import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions } from 'express';
import { LIMITS } from '@researchflow/shared';
import type { AppConfig } from './config.js';

export const SESSION_COOKIE = 'rf_session';
export const SESSION_IDLE_MS = LIMITS.auth.sessionIdleDays * 24 * 60 * 60 * 1000;
export const SESSION_TOTAL_MS = LIMITS.auth.sessionTotalDays * 24 * 60 * 60 * 1000;
/** Avoids a database write and Set-Cookie on every request while honouring idle expiry. */
export const SESSION_RENEWAL_THROTTLE_MS = 60_000;

/** SEC-002: 32 random bytes; only the SHA-256 hex digest is stored. */
export function generateSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(LIMITS.auth.tokenBytes).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  return { token, tokenHash };
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** SEC-002 cookie attributes; maxAge can be shortened on renewal to respect the 30-day cap. */
export function sessionCookieOptions(config: AppConfig, maxAgeMs = SESSION_IDLE_MS): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function sessionExpiry(now = new Date()): { lastSeenAt: Date; expiresAt: Date } {
  return { lastSeenAt: now, expiresAt: new Date(now.getTime() + SESSION_IDLE_MS) };
}

export function totalExpiryLimit(now = new Date()): Date {
  return new Date(now.getTime() - SESSION_TOTAL_MS);
}

/** FR-004: idle expiry capped by the absolute 30-day lifetime from session creation. */
export function boundedExpiry(createdAt: Date, now: Date): Date {
  const idle = sessionExpiry(now).expiresAt;
  const absolute = new Date(createdAt.getTime() + SESSION_TOTAL_MS);
  return idle < absolute ? idle : absolute;
}
