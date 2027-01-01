import type { Request, RequestHandler } from 'express';
import type { User } from '@researchflow/shared';
import { AppError } from '../../core/errors.js';
import { SESSION_COOKIE } from '../../core/session.js';
import type { AuthService } from './service.js';

/** Loads the active session (if any) for each request; invalid cookies are ignored. */
export const attachSession = (service: AuthService): RequestHandler => {
  return async (req, _res, next) => {
    try {
      const cookies = req.cookies as Record<string, string> | undefined;
      const token = cookies?.[SESSION_COOKIE];
      if (token) {
        const session = await service.resolveSession(token);
        if (session) {
          req.auth = session;
        }
      }
      next();
    } catch (error) {
      next(error);
    }
  };
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.auth) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Sign in required'));
    return;
  }
  next();
};

/** Returns the guaranteed auth context set by requireAuth, or throws 401. */
export function currentAuth(req: Request): { user: User; sessionId: string } {
  if (!req.auth) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in required');
  return req.auth;
}
