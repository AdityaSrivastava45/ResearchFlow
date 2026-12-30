import { errorEnvelopeSchema, type ErrorDetails, LIMITS } from '@researchflow/shared';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: ErrorDetails,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiClientCallbacks {
  onUnauthenticated?: (() => void) | undefined;
  onSlowRequest?: ((slow: boolean) => void) | undefined;
  onRequestId?: ((requestId: string) => void) | undefined;
}

export interface ApiClientOptions extends ApiClientCallbacks {
  baseUrl?: string;
  slowThresholdMs?: number;
  fetchImpl?: typeof fetch;
}

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Shared HTTP client: CSRF header, error mapping, 401 redirect, cold-start notice (NFR-003). */
export class ApiClient {
  private readonly baseUrl: string;
  private readonly slowThresholdMs: number;
  private readonly fetchImpl: typeof fetch;
  private callbacks: ApiClientCallbacks;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? '';
    this.slowThresholdMs = options.slowThresholdMs ?? 3000;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.callbacks = {
      onUnauthenticated: options.onUnauthenticated,
      onSlowRequest: options.onSlowRequest,
      onRequestId: options.onRequestId,
    };
  }

  setCallbacks(callbacks: ApiClientCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (STATE_CHANGING_METHODS.has(method)) {
      headers.set('X-RF-Client', 'web');
    }
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const url = `${this.baseUrl}${path}`;
    const isRead = method === 'GET' || method === 'HEAD';

    for (let attempt = 0; attempt < (isRead ? 2 : 1); attempt += 1) {
      let slowTimer: ReturnType<typeof setTimeout> | undefined;
      try {
        slowTimer = setTimeout(() => this.callbacks.onSlowRequest?.(true), this.slowThresholdMs);
        const response = await this.fetchImpl(url, {
          ...init,
          method,
          headers,
          credentials: 'include',
        });
        const requestId = response.headers.get('X-Request-Id');
        if (requestId) this.callbacks.onRequestId?.(requestId);
        return await this.parseResponse<T>(response);
      } catch (error) {
        if (error instanceof ApiError) {
          if (error.status === 401) {
            this.callbacks.onUnauthenticated?.();
          }
          if (isRead && attempt === 0 && error.status >= 502) {
            continue;
          }
          throw error;
        }
        if (isRead && attempt === 0) {
          continue;
        }
        throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the server');
      } finally {
        if (slowTimer !== undefined) clearTimeout(slowTimer);
        this.callbacks.onSlowRequest?.(false);
      }
    }

    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the server');
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    if (response.status === 204) {
      return undefined as T;
    }

    const text = await response.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = undefined;
    }

    if (!response.ok) {
      const parsed = errorEnvelopeSchema.safeParse(body);
      if (parsed.success) {
        throw new ApiError(
          response.status,
          parsed.data.error.code,
          parsed.data.error.message,
          parsed.data.error.details,
          parsed.data.error.requestId,
        );
      }
      throw new ApiError(response.status, 'INTERNAL_ERROR', 'Request failed');
    }

    return body as T;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    const init: RequestInit = { method: 'POST' };
    if (body !== undefined) init.body = JSON.stringify(body);
    return this.request<T>(path, init);
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
  }

  delete<T = void>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient({
  slowThresholdMs: LIMITS.api.slowThresholdMs,
});
