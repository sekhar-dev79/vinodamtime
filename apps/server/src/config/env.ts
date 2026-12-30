import { z } from 'zod';

/** The account that owns the site. It can always open the admin page, after its password. Others are added with ADMIN_USERNAMES. */
const OWNER_USERNAME = 'usernamechandu';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(4000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  STORAGE_MODE: z.enum(['mongo', 'memory']).default('memory'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/vinodamtime?replicaSet=rs0'),
  REDIS_URL: z.string().optional().default(''),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'),
  SESSION_COOKIE_NAME: z.string().default('vt_session'),
  SESSION_COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(72),
  ROOM_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(10).default(240),
  ROOM_JOIN_LIMIT_MAX: z.coerce.number().int().min(5).default(30),
  /** More usernames that may open the admin page, with commas between them. The account has to exist before its name is put here. */
  ADMIN_USERNAMES: z.string().default(''),
  /** Set by the host: which commit is running */
  RENDER_GIT_COMMIT: z.string().optional(),
});

export type AppEnv = z.infer<typeof envSchema> & { corsOriginList: string[]; adminUsernames: ReadonlySet<string> };

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  const env = parsed.data;
  if (env.NODE_ENV === 'production' && env.STORAGE_MODE === 'memory') {
    throw new Error(
      'STORAGE_MODE=memory is strictly forbidden when NODE_ENV=production. Configure MONGODB_URI and STORAGE_MODE=mongo.',
    );
  }
  return {
    ...env,
    adminUsernames: new Set([OWNER_USERNAME, ...env.ADMIN_USERNAMES.split(',')].map((s) => s.trim().toLowerCase()).filter(Boolean)),
    corsOriginList: env.CORS_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
