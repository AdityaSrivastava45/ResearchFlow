import { describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError } from './api-client.js';

function fakeResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = { 'X-Request-Id': 'req_abc' },
): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as Response;
}

describe('SEC-003 / NFR-003 API client foundation', () => {
  it('SEC-003 sends X-RF-Client on state-changing requests', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(fakeResponse(204, undefined));
    const client = new ApiClient({ fetchImpl });

    await client.post('/api/v1/auth/logout', {});

    expect(fetchImpl).toHaveBeenCalledOnce();
    const init = fetchImpl.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(init.headers).get('X-RF-Client')).toBe('web');
    expect(init.credentials).toBe('include');
  });

  it('Maps error envelopes into ApiError with code, details and requestId', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      fakeResponse(422, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
          details: [{ field: 'title', message: 'Required' }],
          requestId: 'req_123',
        },
      }),
    );
    const client = new ApiClient({ fetchImpl });

    await expect(client.patch('/api/v1/projects/1', { title: '' })).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'VALIDATION_ERROR',
      details: [{ field: 'title', message: 'Required' }],
      requestId: 'req_123',
    });
  });

  it('FR-004 triggers the unauthenticated callback on 401', async () => {
    const onUnauthenticated = vi.fn();
    const fetchImpl = vi.fn().mockResolvedValue(
      fakeResponse(401, {
        error: { code: 'UNAUTHENTICATED', message: 'Sign in required', requestId: 'req_401' },
      }),
    );
    const client = new ApiClient({ fetchImpl, onUnauthenticated });

    await expect(client.get('/api/v1/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthenticated).toHaveBeenCalledOnce();
  });

  it('NFR-003 retries reads once on 503 and surfaces slow requests', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        fakeResponse(503, { error: { code: 'NOT_READY', message: 'Waking', requestId: 'r1' } }),
      )
      .mockResolvedValueOnce(fakeResponse(200, { status: 'ready' }));
    const onSlowRequest = vi.fn();
    const client = new ApiClient({ fetchImpl, onSlowRequest, slowThresholdMs: 1 });

    const result = await client.get<{ status: string }>('/ready');

    expect(result.status).toBe('ready');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(onSlowRequest).toHaveBeenCalledWith(false);
  });
});
