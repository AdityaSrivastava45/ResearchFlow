/**
 * FR-007 operator password reset (CLI only; no HTTP route exists).
 * Usage: npm run password:reset --workspace=@researchflow/api -- --email user@example.com --password 'temp-password'
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { lowercaseEmailSchema, LIMITS } from '@researchflow/shared';
import { loadConfig } from '../core/config.js';
import { createPool, createPrismaClient } from '../core/db.js';
import { createAuthService } from '../modules/auth/service.js';

for (const candidate of [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')]) {
  if (existsSync(candidate)) {
    process.loadEnvFile(candidate);
    break;
  }
}

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index < 0) return undefined;
  return process.argv[index + 1];
}

async function main(): Promise<void> {
  const email = lowercaseEmailSchema.safeParse(argValue('--email'));
  const password = argValue('--password');
  if (
    !email.success ||
    !password ||
    password.length < LIMITS.user.passwordMin ||
    password.length > LIMITS.user.passwordMax
  ) {
    process.stderr.write(
      `Usage: --email <registered-email> --password <${LIMITS.user.passwordMin}-${LIMITS.user.passwordMax} chars>\n`,
    );
    process.exitCode = 1;
    return;
  }

  const config = loadConfig();
  const pool = createPool(config);
  const prisma = createPrismaClient(pool);
  try {
    await createAuthService(prisma).operatorResetPassword(email.data, password);
    process.stdout.write(`Temporary password set for ${email.data}; all sessions revoked.\n`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

await main();
