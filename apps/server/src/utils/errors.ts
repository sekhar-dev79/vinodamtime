export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function toErrorResponse(err: unknown): {
  statusCode: number;
  body: { ok: false; error: { code: string; message: string; details?: unknown } };
} {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      body: {
        ok: false,
        error: { code: err.code, message: err.message, details: err.details },
      },
    };
  }
  return {
    statusCode: 500,
    body: {
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong on our side. Please try again.',
      },
    },
  };
}
