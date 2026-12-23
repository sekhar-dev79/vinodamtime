import pino from 'pino';

export function createLogger(level: string = 'info') {
  return pino({
    level,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'password',
        'token',
        'tokenHash',
        'nonce',
        'sequence',
      ],
      censor: '[REDACTED]',
    },
    base: { service: 'vinodamtime-server' },
  });
}

export type AppLogger = ReturnType<typeof createLogger>;
