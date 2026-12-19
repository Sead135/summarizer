/**
 * Vercel serverless entry: all routes rewrite here (see vercel.json).
 * `npm run build` compiles Nest to `dist/`; this handler reuses a cached Express instance
 * across warm invocations (createNestExpressApp in nest-app.ts).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<unknown> {
  const { createNestExpressApp } = await import('../dist/nest-app');
  const app = await createNestExpressApp();
  return app(req, res);
}
