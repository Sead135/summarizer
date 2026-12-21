# Tasks

Status: `todo` / `in progress` / `review` / `done` / `blocked`.

Frontend and backend work in parallel against `docs/API_CONTRACT.md`. QA starts immediately with scenarios.

## Dependency overview

```
ORC-1 ─┬─ BE-1 ─┬─ BE-2 ─┬─ BE-4 ─┬─ BE-6 ─┐
       │        │        └─ BE-5 ─┘        │
       │        └─ BE-3 ──────────┘        │
       ├─ FE-1 ─┬─ FE-2 ─┐                 ├─ DEP-1 ─ QA-4 ─ DOC-1
       │        └─ FE-3 ─┴─ FE-4 ──────────┤
       └─ QA-1 ─┬─ QA-2 (after BE-6) ──────┤
                └─ QA-3 (after FE-4) ──────┘
```

---

## Orchestrator

### ORC-1. Specification and contract — `done`
- Files: `docs/*`.
- Acceptance: SPEC, ARCHITECTURE, API_CONTRACT, DECISIONS, TASKS approved by the user.

---

## Backend (scope: `backend/`)

### BE-1. Scaffold NestJS project — `done`
- Depends on: ORC-1.
- Scope: Nest project (strict TS), `config` module with Zod-validated env, `GET /api/health`, global `/api` prefix, `AppError` + error codes, global exception filter (contract error format, `500 INTERNAL_ERROR` fallback, no leaked details), `ZodValidationPipe`, JSON body limit 256 KB → `413 PAYLOAD_TOO_LARGE`, malformed JSON → `400 VALIDATION_ERROR`, Vercel deployment entry, `.env.example`.
- Acceptance: `npm run build`, `npm run lint`, `npm test` pass; `GET /api/health` returns `{ "status": "ok" }` locally; Vercel entry approach verified and documented.

### BE-2. Database layer — `done`
- Depends on: BE-1.
- Scope: Drizzle + `@neondatabase/serverless`, schema for `summaries` and `rate_limits` (see ARCHITECTURE), drizzle-kit config, initial migration, `db:generate` / `db:migrate` scripts.
- Acceptance: migration applies cleanly to an empty Neon database; build passes.

### BE-3. LlmService — `done`
- Depends on: BE-1.
- Scope: OpenRouter client via `fetch`, system prompt v1 + `PROMPT_VERSION`, `json_schema` with `json_object` fallback, `SummaryResultSchema` (Zod), one retry on invalid output, overall `LLM_TIMEOUT_MS` deadline, error mapping to `LLM_ERROR` / `LLM_UNAVAILABLE` / `LLM_TIMEOUT`.
- Acceptance: unit tests with mocked `fetch` cover valid output, invalid → retry → success, invalid twice → `LLM_ERROR`, provider 429 → `LLM_UNAVAILABLE`, timeout → `LLM_TIMEOUT`, fallback to `json_object`. Manual check against the real model with the SPEC example: two tasks, both `deadline: null`.

### BE-4. Summarize endpoint with cache — `done`
- Depends on: BE-2, BE-3.
- Scope: `normalize()`, cache key, `SummarizeService` (lookup → LLM → store `ON CONFLICT DO NOTHING`, DB failure → no-cache with warning), `SummarizeController` with request schema per contract.
- Acceptance: unit tests for normalization (whitespace variants → same key; model/prompt version change → different key), cache hit/miss, DB failure fallback. Response shape matches contract including `cached`.

### BE-5. Rate limiting — `done`
- Depends on: BE-2.
- Scope: `RateLimitService` (atomic upsert, opportunistic cleanup), `RateLimitGuard` on `POST /api/summarize`, IP from `x-forwarded-for`, `Retry-After` header, fail-open on DB errors, env `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_SEC`.
- Acceptance: unit tests for under/over limit, header value, fail-open.

### BE-7. Async summarize jobs — `done`
- Depends on: BE-6.
- Scope: Neon `summarize_jobs` table + migration, `POST /api/summarize` cache-hit `200` / miss `202 { jobId }`, in-process worker (`waitUntil` on Vercel), `GET /api/summarize/jobs/:jobId`, reuse in-flight job for the same cache key, stale job → `LLM_TIMEOUT`, transcript never persisted, GET not rate-limited, `maxDuration` 120, `LLM_TIMEOUT_MS` default 90000, unit + e2e tests.
- Acceptance: contract responses and error shapes; `npm test`, `npm run test:e2e`, lint and build pass; migration applies.

### BE-6. CORS and e2e tests — `done`
- Depends on: BE-4, BE-5.
- Scope: CORS from `ALLOWED_ORIGINS`; supertest e2e with mocked LLM and DB: 200, 400 (empty, whitespace, too long, wrong type, malformed JSON), 413, 429, error format for 5xx, CORS preflight allowed/denied origin.
- Acceptance: all e2e tests pass; build and lint pass.

---

## Frontend (scope: `frontend/`)

### FE-1. Scaffold and API client — `done`
- Depends on: ORC-1.
- Scope: Vite + React + strict TS, Tailwind v4, TanStack Query provider, Vitest + RTL setup, `VITE_API_URL`, `api/summarize.ts` (typed per contract, `ApiError` with `code`/`message`, fallback message for network/non-contract errors), `.env.example`.
- Acceptance: `npm run build`, `npm run lint`, `npm test` pass; unit tests for API client error parsing.

### FE-2. Input form and file loading — `done`
- Depends on: FE-1.
- Scope: textarea with label, live counter (`trim().length` / 50 000), empty/whitespace hint without request, over-limit state, submit button; `FileDropzone` (button + drag-and-drop, `.txt/.md/.vtt/.srt`, max 1 MB, replaces text), `transcriptFile.ts` with vtt/srt cleanup; file errors near the upload area.
- Acceptance: tests — empty submit sends no request and shows hint; over-limit disables submit; `.vtt` content loads without timestamps; unsupported type / oversized file shows error and keeps text.

### FE-3. Result and request states — `done`
- Depends on: FE-1.
- Scope: `useSummarize` (useMutation), `ResultSkeleton` + disabled button while pending, `SummaryResult` (summary section, tasks list with optional assignee/deadline, explicit "no tasks" state), `ErrorState` with message and Retry (re-sends current text; text preserved).
- Acceptance: tests with mocked fetch — loading visible; two sections rendered; assignee/deadline hidden when `null`; empty tasks message; error shows API message; Retry re-sends; text unchanged after error.

### FE-5. Poll summarize jobs — `done`
- Depends on: ORC-1 contract for D-13; can start against mocked API while BE-7 lands.
- Scope: handle `POST` `200` result and `202` job; poll `GET /api/summarize/jobs/:jobId` ~1.5 s; keep skeleton, error + Retry, preserved text; update API client and UI tests.
- Acceptance: cache hit still renders immediately; queued job stays on the loading state until `done`; `failed` shows contract message; `npm test`, lint and build pass.

### FE-4. Design, responsiveness, accessibility — `done`
- Depends on: FE-2, FE-3.
- Scope: polished visual design (typography, spacing, color, empty/initial state, transitions), mobile and desktop layouts, keyboard navigation, focus states, `aria-live` for result/error, Russian UI copy.
- Acceptance: checked manually at 375 px and 1440 px; keyboard-only flow works; no console errors; screenshots attached to the report.

---

## QA (scope: test files, `docs/QA_SCENARIOS.md`)

### QA-1. Test scenarios — `done`
- Depends on: ORC-1.
- Scope: `docs/QA_SCENARIOS.md` covering every SPEC acceptance criterion, FR/NFR, negative and boundary cases (49 999 / 50 000 / 50 001 chars, whitespace-only, unicode, prompt injection, no-task meeting, English input, rate limit, cache hit).
- Acceptance: each FR and acceptance criterion maps to at least one scenario.

### QA-2. API verification — `done`
- Depends on: QA-1, BE-6.
- Scope: run backend tests; manual/contract checks against a locally running backend with a real model and DB.
- Acceptance: defect report per `qa.mdc`.

### QA-3. Frontend verification — `done`
- Depends on: QA-1, FE-4.
- Scope: run frontend tests; browser check of all states against a local backend.
- Acceptance: defect report per `qa.mdc`.

### QA-5. Queue contract scenarios — `done`
- Depends on: D-13 contract.
- Scope: update `docs/QA_SCENARIOS.md` for `202` + polling, GET job statuses, LLM errors on the job endpoint, stale timeout, polling not rate-limited. After BE-7/FE-5: run automated tests and local API/UI checks.
- Acceptance: scenarios cover the new contract; test run reported.

### QA-4. Production regression — `todo`
- Depends on: DEP-1.
- Scope: full scenario run on the deployed app, including CORS from a foreign origin and rate limit.
- Acceptance: no Critical/High defects open.

---

## Deployment and docs

### DEP-1. Neon + Vercel deployment — `blocked`
- Depends on: BE-6, FE-4.
- Needs from the user: approval to push secrets to Vercel / confirm production env in dashboard.
- Done so far: Neon migrated; Vercel projects `summarize-api` + `summarize-web` created and linked; local e2e verified.
- Remaining: set Production env vars, `vercel --prod` for both, set `ALLOWED_ORIGINS` to the live frontend URL, then QA-4.
- Acceptance: deployed frontend works end-to-end against deployed backend.

### DOC-1. README — `done`
- Depends on: DEP-1.
- Scope: what the app does, live URL, local setup (both projects), env vars, migrations, tests, technical decisions (from DECISIONS), limitations (free model limits and logging, CORS ≠ auth, fail-open rate limit, text formats only), future improvements.
- Acceptance: a fresh clone can be run following the README alone.

### Video — owner: user
- Script outline can be prepared after QA-4 on request.
