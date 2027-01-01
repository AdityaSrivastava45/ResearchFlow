import { Router } from 'express';
import {
  LIMITS,
  loginInSchema,
  passwordInSchema,
  profileInSchema,
  registerInSchema,
} from '@researchflow/shared';
import type { AppConfig } from '../../core/config.js';
import { createAuthRateLimiter } from '../../core/middleware/security.js';
import { SESSION_COOKIE, sessionCookieOptions } from '../../core/session.js';
import { currentAuth, requireAuth } from './middleware.js';
import type { AuthService } from './service.js';

export function createAuthRouter(service: AuthService, config: AppConfig): Router {
  const router = Router();
  const authLimiter = createAuthRateLimiter(LIMITS.auth.loginRateLimit);
  const cookieOptions = sessionCookieOptions(config);

  // API-001
  router.post('/register', authLimiter, async (req, res, next) => {
    try {
      const input = registerInSchema.parse(req.body);
      const { user, token } = await service.register(input);
      res.cookie(SESSION_COOKIE, token, cookieOptions);
      res.status(201).json(user);
    } catch (error) {
      next(error);
    }
  });

  // API-002
  router.post('/login', authLimiter, async (req, res, next) => {
    try {
      const input = loginInSchema.parse(req.body);
      const { user, token } = await service.login(input.email, input.password);
      res.cookie(SESSION_COOKIE, token, cookieOptions);
      res.status(200).json(user);
    } catch (error) {
      next(error);
    }
  });

  // API-003
  router.post('/logout', requireAuth, async (req, res, next) => {
    try {
      await service.logout(currentAuth(req).sessionId);
      res.clearCookie(SESSION_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax' });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  // API-004
  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      res.status(200).json(await service.getMe(currentAuth(req).user.id));
    } catch (error) {
      next(error);
    }
  });

  // API-005
  router.patch('/me', requireAuth, async (req, res, next) => {
    try {
      const input = profileInSchema.parse(req.body);
      res.status(200).json(await service.updateProfile(currentAuth(req).user.id, input));
    } catch (error) {
      next(error);
    }
  });

  // API-006
  router.post('/password', requireAuth, async (req, res, next) => {
    try {
      const input = passwordInSchema.parse(req.body);
      await service.changePassword(currentAuth(req).user.id, currentAuth(req).sessionId, input);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
