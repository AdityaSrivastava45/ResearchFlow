import { Router } from 'express';
import { AppError } from '../../core/errors.js';
import type { HealthService } from './service.js';

export function createHealthRouter(service: HealthService): Router {
  const router = Router();

  // API-080: liveness check, never queries the database (PRD §13 free-tier constraint).
  router.get('/health', (_req, res) => {
    res.status(200).json(service.getHealth());
  });

  // API-081: readiness check, requires a reachable database.
  router.get('/ready', async (_req, res, next) => {
    try {
      const ready = await service.checkReady();
      if (!ready) {
        next(new AppError(503, 'NOT_READY', 'Database is not ready'));
        return;
      }
      res.status(200).json({ status: 'ready' });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
