import { Router } from 'express';
import {
  deleteProjectInSchema,
  projectInSchema,
  projectListQuerySchema,
  projectPatchSchema,
} from '@researchflow/shared';
import type { DbClient } from '../../core/db.js';
import { requireAuth, currentAuth } from '../auth/middleware.js';
import { assertOwner, projectContextOf, requireMember } from '../members/policy.js';
import { createProjectService } from './service.js';

export function createProjectsRouter(prisma: DbClient): Router {
  const router = Router();
  const service = createProjectService(prisma);

  // API-010
  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const query = projectListQuerySchema.parse(req.query);
      res
        .status(200)
        .json(
          await service.list(
            currentAuth(req).user.id,
            query.q,
            query.status,
            query.page,
            query.pageSize,
          ),
        );
    } catch (error) {
      next(error);
    }
  });

  // API-011
  router.post('/', requireAuth, async (req, res, next) => {
    try {
      const input = projectInSchema.parse(req.body);
      res.status(201).json(await service.create(currentAuth(req).user.id, input));
    } catch (error) {
      next(error);
    }
  });

  // API-012
  router.get('/:pid', requireMember(prisma, 'VIEWER'), async (req, res, next) => {
    try {
      const context = projectContextOf(req);
      res.status(200).json(await service.get(context.id, context.role));
    } catch (error) {
      next(error);
    }
  });

  // API-013 (Owner only; unarchive allowed on archived projects)
  router.patch('/:pid', requireMember(prisma, 'OWNER'), async (req, res, next) => {
    try {
      const context = projectContextOf(req);
      assertOwner(context.role);
      const input = projectPatchSchema.parse(req.body);
      res.status(200).json(await service.update(context.id, currentAuth(req).user.id, input));
    } catch (error) {
      next(error);
    }
  });

  // API-014
  router.delete('/:pid', requireMember(prisma, 'OWNER'), async (req, res, next) => {
    try {
      const context = projectContextOf(req);
      assertOwner(context.role);
      const input = deleteProjectInSchema.parse(req.body);
      await service.delete(context.id, currentAuth(req).user.id, input);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
