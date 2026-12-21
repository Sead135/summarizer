# Meeting Summarizer — Backend

NestJS API for the Meeting Summarizer project.

## Local development

```bash
cp .env.example .env   # fill in secrets
npm install
npm run start:dev
```

Health: `GET http://localhost:3000/api/health` → `{ "status": "ok" }`.

CORS is enforced from `ALLOWED_ORIGINS` (comma-separated): methods `GET`, `POST`, `OPTIONS`; header `Content-Type`.

## Vercel

Deploy with **Root Directory** = `backend/`.

- `vercel.json` rewrites every path to `api/index.ts` (serverless function, `maxDuration` 120s).
- `buildCommand` runs `nest build`; the handler imports the compiled app from `dist/nest-app.js` and caches the Express instance between invocations.
- `outputDirectory` is `public/` (empty on purpose): the API has no static assets, and Vercel still requires an output directory after a custom build.

## Scripts

| Command                | Description                             |
| ---------------------- | --------------------------------------- |
| `npm run build`        | Compile Nest (`dist/`)                  |
| `npm run lint`         | ESLint                                  |
| `npm run lint:fix`     | ESLint with autofix                     |
| `npm run format`       | Prettier write                          |
| `npm run format:check` | Prettier check                          |
| `npm test`             | Unit + e2e tests (Jest)                 |
| `npm run db:generate`  | Generate Drizzle migrations from schema |
| `npm run db:migrate`   | Apply migrations to `DATABASE_URL`      |
