import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { makeFakePool, makeTestApp } from './helpers.js';

describe('API-080 / API-081 health and readiness', () => {
  it('AC-080 /health returns HTTP 200 with commit and never queries the database', async () => {
    const query = vi.fn();
    const { app } = makeTestApp(makeFakePool(query));

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', commit: 'test-commit' });
    expect(query).not.toHaveBeenCalled();
    expect(response.headers['x-request-id']).toMatch(/^req_[0-9a-f]{24}$/);
  });

  it('AC-081 /ready returns HTTP 200 when the database responds', async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] });
    const { app } = makeTestApp(makeFakePool(query));

    const response = await request(app).get('/ready');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ready' });
    expect(query).toHaveBeenCalledOnce();
    expect(query).toHaveBeenCalledWith('SELECT 1');
  });

  it('AC-081 /ready returns HTTP 503 with the error envelope when the database fails', async () => {
    const query = vi.fn().mockRejectedValue(new Error('connection refused'));
    const { app } = makeTestApp(makeFakePool(query));

    const response = await request(app).get('/ready');

    expect(response.status).toBe(503);
    const body = response.body as { error: { code: string; requestId: string } };
    expect(body.error.code).toBe('NOT_READY');
    expect(body.error.requestId).toMatch(/^req_/);
    expect(JSON.stringify(response.body)).not.toContain('connection refused');
  });
});
