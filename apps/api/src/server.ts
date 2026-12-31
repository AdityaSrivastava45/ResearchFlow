import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from './app.js';

/** Loads the local .env file in development (platform env vars are used in production). */
function loadLocalEnv(): void {
  if (process.env.NODE_ENV === 'production') return;
  for (const candidate of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')]) {
    if (existsSync(candidate)) {
      process.loadEnvFile(candidate);
      return;
    }
  }
}

function main(): void {
  loadLocalEnv();
  let instance;
  try {
    instance = createApp();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`ResearchFlow API failed to start: ${message}\n`);
    process.exit(1);
  }

  const { app, config, pool, prisma, logger } = instance;
  const server = app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, 'ResearchFlow API listening');
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down API');
    server.close((error) => {
      void Promise.all([prisma.$disconnect(), pool.end()]).catch((dbError: unknown) => {
        logger.error({ err: dbError }, 'Error closing database connections');
      });
      logger.flush();
      process.exit(error ? 1 : 0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main();
