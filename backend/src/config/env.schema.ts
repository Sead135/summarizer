import { z } from 'zod';

/** Validated at startup; see docs/ARCHITECTURE.md */
export const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  OPENROUTER_API_KEY: z.string().min(1, 'OPENROUTER_API_KEY is required'),
  OPENROUTER_MODEL: z
    .string()
    .min(1)
    .default('nvidia/nemotron-3-ultra-550b-a55b:free'),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(90000),
  ALLOWED_ORIGINS: z.string().min(1, 'ALLOWED_ORIGINS is required'),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_WINDOW_SEC: z.coerce.number().int().positive().default(60),
  PORT: z.coerce.number().int().positive().default(3000),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv = process.env): EnvConfig {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}

export const APP_CONFIG = Symbol('APP_CONFIG');

export type AppConfig = {
  readonly databaseUrl: string;
  readonly openRouterApiKey: string;
  readonly openRouterModel: string;
  readonly llmTimeoutMs: number;
  readonly allowedOrigins: readonly string[];
  readonly rateLimitMax: number;
  readonly rateLimitWindowSec: number;
};

export function createAppConfig(
  source: NodeJS.ProcessEnv = process.env,
): AppConfig {
  const env = parseEnv(source);
  return {
    databaseUrl: env.DATABASE_URL,
    openRouterApiKey: env.OPENROUTER_API_KEY,
    openRouterModel: env.OPENROUTER_MODEL,
    llmTimeoutMs: env.LLM_TIMEOUT_MS,
    allowedOrigins: env.ALLOWED_ORIGINS.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    rateLimitMax: env.RATE_LIMIT_MAX,
    rateLimitWindowSec: env.RATE_LIMIT_WINDOW_SEC,
  };
}
