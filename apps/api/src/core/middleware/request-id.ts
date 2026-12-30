import { randomBytes } from 'node:crypto';
import type { RequestHandler } from 'express';
import { pinoHttp } from 'pino-http';
import type pino from 'pino';
import { LIMITS } from '@researchflow/shared';

export function createRequestId(): string {
  return LIMITS.api.requestIdPrefix + randomBytes(12).toString('hex');
}

/** Attaches a stable request ID, emits structured access logs and sets X-Request-Id. */
export function requestContext(logger: pino.Logger): RequestHandler {
  const httpLogger = pinoHttp({
    logger,
    genReqId: () => createRequestId(),
  });

  return (req, res, next) => {
    httpLogger(req as never, res as never, (error?: unknown) => {
      const id = req.id;
      if (typeof id === 'string' || typeof id === 'number') {
        res.setHeader('X-Request-Id', String(id));
      }
      if (error) {
        next(error);
      } else {
        next();
      }
    });
  };
}
