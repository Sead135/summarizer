import { parseEnv } from './env.schema';

describe('parseEnv', () => {
  it('applies defaults for optional variables', () => {
    const env = parseEnv({
      DATABASE_URL: 'postgresql://localhost/db',
      OPENROUTER_API_KEY: 'key',
      ALLOWED_ORIGINS: 'http://localhost:5173,http://127.0.0.1:5173',
    });

    expect(env.OPENROUTER_MODEL).toBe('nvidia/nemotron-3-ultra-550b-a55b:free');
    expect(env.LLM_TIMEOUT_MS).toBe(90000);
    expect(env.RATE_LIMIT_MAX).toBe(10);
    expect(env.RATE_LIMIT_WINDOW_SEC).toBe(60);
    expect(env.PORT).toBe(3000);
  });

  it('throws when required variables are missing', () => {
    expect(() => parseEnv({})).toThrow(/Invalid environment configuration/);
  });
});
