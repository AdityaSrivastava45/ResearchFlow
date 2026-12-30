import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import type { ErrorDetails } from '@researchflow/shared';
import { LIMITS } from '@researchflow/shared';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'CSRF_REJECTED'
  | 'NOT_FOUND'
  | 'USER_NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'VERSION_CONFLICT'
  | 'PROJECT_ARCHIVED'
  | 'DUPLICATE_DOI'
  | 'DUPLICATE_NAME'
  | 'DUPLICATE_VERSION'
  | 'DATASET_IN_USE'
  | 'ALREADY_MEMBER'
  | 'OWNER_REQUIRED'
  | 'FILE_TOO_LARGE'
  | 'QUOTA_EXCEEDED'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'VALIDATION_ERROR'
  | 'INVALID_REFERENCE'
  | 'RATE_LIMITED'
  | 'NOT_READY'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: ErrorDetails,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (message = 'Bad request') => new AppError(400, 'BAD_REQUEST', message);
export const notFound = (message = 'Resource not found') => new AppError(404, 'NOT_FOUND', message);
export const validationError = (details: ErrorDetails) =>
  new AppError(422, 'VALIDATION_ERROR', 'Invalid input', details);

export function requestIdOf(req: Request): string {
  return typeof req.id === 'string' ? req.id : LIMITS.api.requestIdPrefix + 'unknown';
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = requestIdOf(req);
  const log = req.log;

  if (err instanceof ZodError) {
    const details: ErrorDetails = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    res.status(422).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details, requestId },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        requestId,
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
    res.status(400).json({
      error: { code: 'BAD_REQUEST', message: 'Malformed JSON body', requestId },
    });
    return;
  }

  if (typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'FILE_TOO_LARGE',
        message: 'Request body exceeds the allowed size',
        requestId,
      },
    });
    return;
  }

  log.error({ err, requestId }, 'Unhandled error');
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error', requestId },
  });
}
