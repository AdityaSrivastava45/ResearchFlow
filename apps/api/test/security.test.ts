import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { makeFakePool, makeTestApp, WEB_HEADERS } from './helpers.js';

interface ErrorBody {
  error: { code: string; message: string; requestId: string };
}

const emptyPool = () => Promise.resolve({ rows: [] });

describe('SEC-003 / SEC-006 / SEC-005 API foundation', () => {
  it('SEC-003 rejects state-changing requests without X-RF-Client and matching Origin', async () => {
    const { app } = makeTestApp(makeFakePool(emptyPool));

    const missing = await request(app).post('/api/v1/auth/login').send({});
    expect(missing.status).toBe(403);
    expect((missing.body as ErrorBody).error.code).toBe('CSRF_REJECTED');

    const wrongOrigin = await request(app)
      .post('/api/v1/auth/login')
      .set({ ...WEB_HEADERS, Origin: 'http://evil.example' })
      .send({});
    expect(wrongOrigin.status).toBe(403);
    expect((wrongOrigin.body as ErrorBody).error.code).toBe('CSRF_REJECTED');
  });

  it('SEC-006 sets Helmet security headers and a self-only CSP', async () => {
    const { app } = makeTestApp(makeFakePool(emptyPool));

    const response = await request(app).get('/health');

    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
  });

  it('SEC-005 returns 404 NOT_FOUND envelope for unknown API routes', async () => {
    const { app } = makeTestApp(makeFakePool(emptyPool));

    const response = await request(app).get('/api/v1/unknown');

    expect(response.status).toBe(404);
    const body = response.body as ErrorBody;
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.requestId).toMatch(/^req_/);
  });

  it('NFR-009 redacts passwords, cookies and tokens from structured logs', async () => {
    const { Writable } = await import('node:stream');
    const { createLogger } = await import('../src/core/logger.js');
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        lines.push(String(chunk));
        callback();
      },
    });

    const logger = createLogger('info', sink);
    logger.info(
      {
        password: 'top-secret',
        currentPassword: 'current-secret',
        req: { headers: { cookie: 'rf_session=abc', authorization: 'Bearer xyz' } },
        signedUrl: 'https://storage.example/signed?token=abc',
      },
      'sensitive event',
    );

    const output = lines.join('');
    expect(output).toContain('[REDACTED]');
    expect(output).not.toContain('top-secret');
    expect(output).not.toContain('current-secret');
    expect(output).not.toContain('rf_session=abc');
    expect(output).not.toContain('Bearer xyz');
    expect(output).not.toContain('signed?token=abc');
  });
});
