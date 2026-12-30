import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Router, type Express } from 'express';
import type { S3Client } from '@aws-sdk/client-s3';
import type pino from 'pino';
import type { Pool } from 'pg';
import { loadConfig, parseTrustProxy, type AppConfig } from './core/config.js';
import { createPool } from './core/db.js';
import { errorHandler, notFound } from './core/errors.js';
import { createLogger } from './core/logger.js';
import { requestContext } from './core/middleware/request-id.js';
import { securityMiddleware } from './core/middleware/security.js';
import { createS3Client } from './core/storage.js';
import { createHealthRouter } from './modules/health/routes.js';
import { createHealthService } from './modules/health/service.js';

export interface AppDependencies {
  config?: AppConfig;
  pool?: Pool;
  s3?: S3Client;
  logger?: pino.Logger;
}

export interface ResearchFlowApp {
  app: Express;
  config: AppConfig;
  pool: Pool;
  s3: S3Client;
  logger: pino.Logger;
}

export function createApp(deps: AppDependencies = {}): ResearchFlowApp {
  const config = deps.config ?? loadConfig();
  const logger = deps.logger ?? createLogger(config.logLevel);
  const pool = deps.pool ?? createPool(config);
  const s3 = deps.s3 ?? createS3Client(config);

  const app = express();
  app.disable('x-powered-by');

  const trustProxy = parseTrustProxy(config.trustProxy);
  if (trustProxy !== false) {
    app.set('trust proxy', trustProxy);
  }

  app.use(requestContext(logger));
  app.use(securityMiddleware(config));
  app.use(createHealthRouter(createHealthService(pool, config.commitSha)));

  // Module routes (M1–M8) are mounted under /api/v1 by Sprints 2–5.
  const apiRouter = Router();
  apiRouter.use((_req, _res, next) => next(notFound('Endpoint not found')));
  app.use('/api/v1', apiRouter);

  // Same-origin static SPA serving for the single-container deployment (PRD §10.1).
  const webDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../web/dist');
  const indexHtml = join(webDist, 'index.html');
  app.use(express.static(webDist, { index: false, fallthrough: true }));
  app.use((req, res, next) => {
    const isReserved =
      req.method !== 'GET' ||
      req.path === '/api' ||
      req.path.startsWith('/api/') ||
      req.path === '/health' ||
      req.path === '/ready';
    if (isReserved || !existsSync(indexHtml)) {
      next();
      return;
    }
    res.sendFile(indexHtml);
  });

  app.use((_req, _res, next) => next(notFound()));
  app.use(errorHandler);

  return { app, config, pool, s3, logger };
}
