process.env.DATABASE_URL ??=
  'postgresql://test:test@localhost:5432/test?sslmode=require';
process.env.OPENROUTER_API_KEY ??= 'test-openrouter-key';
process.env.ALLOWED_ORIGINS ??= 'http://localhost:5173,http://127.0.0.1:5173';
