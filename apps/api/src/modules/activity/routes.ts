import { Router } from 'express';
import { paginationQuerySchema } from '@researchflow/shared';
import type { DbClient } from '../../core/db.js';
import { projectContextOf, requireMember } from '../members/policy.js';
import { listActivity } from './service.js';

/** API-075: reverse-chronological activity; also powers FR-012's 10 latest items. */
export function createActivityRouter(prisma: DbClient): Router {
  const router = Router({ mergeParams: true });
  router.get('/', requireMember(prisma, 'VIEWER'), async (req, res, next) => {
    try {
      const query = paginationQuerySchema.parse(req.query);
      res
        .status(200)
        .json(await listActivity(prisma, projectContextOf(req).id, query.page, query.pageSize));
    } catch (error) {
      next(error);
    }
  });
  return router;
}
