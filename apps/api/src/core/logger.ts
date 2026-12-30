import pino from 'pino';

/** NFR-009 / SEC-001: never emit passwords, cookies, tokens or signed URLs. */
export const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-rf-client"]',
  'res.headers["set-cookie"]',
  'password',
  'currentPassword',
  'newPassword',
  'signedUrl',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.token',
  '*.tokenHash',
  '*.passwordHash',
  '*.signedUrl',
  '*.url',
  '*.secret',
  '*.secretAccessKey',
];

export function createLogger(level: string, destination?: pino.DestinationStream): pino.Logger {
  return pino(
    {
      level,
      base: { service: 'researchflow-api' },
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
      timestamp: pino.stdTimeFunctions.isoTime,
    },
    destination,
  );
}
