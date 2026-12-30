import type { RequestHandler } from 'express';
import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { LIMITS } from '@researchflow/shared';
import type { AppConfig } from '../config.js';
import { AppError } from '../errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** SEC-003: require the web client header and a matching Origin on every write. */
export const csrfGuard = (config: AppConfig): RequestHandler => {
  return (req, _res, next) => {
    if (!STATE_CHANGING_METHODS.has(req.method)) {
      next();
      return;
    }
    const client = req.get('X-RF-Client');
    const origin = req.get('Origin');
    if (client !== 'web' || origin !== config.appOrigin) {
      next(new AppError(403, 'CSRF_REJECTED', 'Invalid client or origin'));
      return;
    }
    next();
  };
};

function rateLimitHandler(
  req: Parameters<RequestHandler>[0],
  res: Parameters<RequestHandler>[1],
): void {
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests, please try again later',
      requestId: req.id ?? `${LIMITS.api.requestIdPrefix}unknown`,
    },
  });
}

/** SEC-004: general request limit; auth and upload limiters are exported for later sprints. */
export const generalRateLimiter: RequestHandler = rateLimit({
  windowMs: LIMITS.auth.generalWindowMs,
  limit: LIMITS.auth.generalRateLimit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: rateLimitHandler,
});

export const createAuthRateLimiter = (limit: number): RequestHandler =>
  rateLimit({
    windowMs: LIMITS.auth.authWindowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: rateLimitHandler,
  });

export const createUploadRateLimiter = (
  keyGenerator: (req: Parameters<RequestHandler>[0]) => string,
): RequestHandler =>
  rateLimit({
    windowMs: LIMITS.auth.uploadWindowMs,
    limit: LIMITS.auth.uploadRateLimit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator,
    handler: rateLimitHandler,
  });

/** SEC-006: self-only CSP, plus the configured storage origin. */
export function securityMiddleware(config: AppConfig): RequestHandler[] {
  return [
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", new URL(config.s3Endpoint).origin],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
    generalRateLimiter,
    csrfGuard(config),
    cookieParser(),
    express.json({ limit: LIMITS.api.jsonBodyBytes }),
  ];
}
