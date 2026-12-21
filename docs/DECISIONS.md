# Architecture Decisions

Each entry: context, decision, consequences. Newest at the bottom.

## D-1. Stack: React + TanStack Query + Tailwind / NestJS + Zod + Drizzle + Neon

- **Context:** Stack is free choice per the assignment. The author is comfortable with it.
- **Decision:** Vite + React + TanStack Query + Tailwind on the frontend; NestJS + Zod + Drizzle + Neon on the backend.
- **Consequences:** NestJS is heavier than needed for one endpoint, but gives clear module boundaries, DI and testability that are easy to explain in the presentation.

## D-2. Structured LLM output validated with Zod

- **Context:** The UI needs two sections; assignee/deadline must be present only when stated; "no tasks" must be explicit.
- **Decision:** The LLM returns JSON `{ summary, tasks[] }` with nullable `assignee`/`deadline`. Use `json_schema` response format where supported, `json_object` fallback otherwise. Validate with Zod; retry once on invalid output.
- **Consequences:** Predictable rendering; the backend never forwards unvalidated model output.

## D-3. OpenRouter with DeepSeek by default

- **Context:** The assignment requires an OpenAI, Anthropic or DeepSeek frontier model. The author preferred a free DeepSeek slug via OpenRouter.
- **Decision:** Use OpenRouter; default `OPENROUTER_MODEL` is `deepseek/deepseek-chat`. Model is configurable via env without code changes.
- **Consequences:** As of implementation time, OpenRouter `:free` DeepSeek variants returned 404 (unavailable). The paid DeepSeek chat model is the reliable default; credits on the OpenRouter account are required. Provider 429/503/404 map to `LLM_UNAVAILABLE`. Can switch to any other OpenRouter model via env for the demo.

## D-11. Local CORS allowlist includes localhost and 127.0.0.1

- **Context:** Vite may be opened as `http://localhost:5173` or `http://127.0.0.1:5173`; browsers treat these as different origins.
- **Decision:** Default local `ALLOWED_ORIGINS` lists both. Production should list only the deployed frontend origin(s).
- **Consequences:** Local FE↔BE integration works regardless of how the user opens Vite; production CORS stays tight.

## D-4. Result cache in Postgres keyed by hash

- **Context:** Repeated processing of the same transcript wastes LLM quota and time.
- **Decision:** Cache key `sha256(normalizedText + model + PROMPT_VERSION)`; store only the key and the validated JSON result. Never store the transcript.
- **Consequences:** Whitespace-only differences hit the cache; prompt/model changes invalidate it automatically; no sensitive text at rest. Cache failure degrades to no-cache, not to an error.

## D-5. Rate limiting in Postgres, fail-open

- **Context:** The backend runs as a Vercel Function; in-memory counters are per-instance and unreliable. Adding Redis is extra infrastructure.
- **Decision:** Fixed-window counter in a `rate_limits` table with an atomic upsert. If the DB is unavailable, allow the request.
- **Consequences:** One extra DB round trip per request. Fail-open favors availability over strict limiting — acceptable for an MVP; the LLM provider limit is a second line of defense.

## D-6. CORS is not access control

- **Context:** Requirement: prevent external use of the API.
- **Decision:** CORS allowlist blocks other websites from calling the API from browsers. Actual abuse protection is rate limiting + input size limits + LLM timeout.
- **Consequences:** Direct calls (curl, scripts) remain possible but are throttled. Documented in README.

## D-7. File upload handled in the browser

- **Context:** File upload is an extra feature, not required by the assignment.
- **Decision:** Only text formats (`.txt`, `.md`, `.vtt`, `.srt`), read client-side; content replaces the text field. `.vtt`/`.srt` timestamps are stripped.
- **Consequences:** Single text-only API endpoint; the user sees and can edit the text before sending. No `.docx`/`.pdf` support.

## D-8. No shared types package

- **Context:** Frontend and backend are separate projects.
- **Decision:** `docs/API_CONTRACT.md` is the source of truth; each side defines its own types.
- **Consequences:** Minimal tooling; risk of drift is covered by QA contract tests.

## D-9. Deployment on Vercel (two projects)

- **Context:** The assignment suggests Vercel; Neon fits serverless.
- **Decision:** Separate Vercel projects for `frontend/` and `backend/`. Frontend calls the backend directly via `VITE_API_URL`.
- **Consequences:** CORS is required. Function `maxDuration` (120 s) bounds the LLM timeout (90 s).

## D-10. Neon project for development

- **Context:** Need Postgres for cache and rate limits.
- **Decision:** Created Neon project `summarize` (`nameless-sunset-64420840`) in `aws-eu-central-1`, Postgres 17, branch `main`, database `neondb`. Connection string lives only in local `.env` files.
- **Consequences:** Local and (later) Vercel environments share the same DB until a separate branch is needed.

## D-12. Temporary free default model

- **Context:** The previous default `deepseek/deepseek-chat` works but is paid. The author asked to run on a free OpenRouter model for now and switch back to a paid slug later via env. `z-ai/glm-5.3:free` was requested as an example, but at switch time it returned upstream 429 from the only provider. DeepSeek / OpenAI / Anthropic had no `:free` slugs.
- **Decision:** Default `OPENROUTER_MODEL` is `nvidia/nemotron-3-ultra-550b-a55b:free`. The model stays configurable through env without code changes. NFR-1 no longer restricts the provider list to OpenAI, Anthropic or DeepSeek.
- **Consequences:** Local default does not spend credits. Free models can 429 and have daily caps (typically 50 requests/day until the OpenRouter account has bought credits). Switch to a paid model by setting `OPENROUTER_MODEL`, for example `deepseek/deepseek-chat` or `z-ai/glm-5.3:free` when that free endpoint recovers.

## D-13. Async summarize jobs in Postgres

- **Context:** Long transcripts can take ~50 s. Holding `POST /api/summarize` open caused `ERR_CONNECTION_RESET` on Vercel around 30 s. Kafka/Upstash would add infrastructure the MVP does not need.
- **Decision:** Keep one public write endpoint. Cache hits still return `200` immediately. Cache misses insert a `summarize_jobs` row and return `202 { jobId }`. The client polls `GET /api/summarize/jobs/:jobId`. The worker runs in-process (`waitUntil` on Vercel). The transcript is not persisted. `maxDuration` is 120 s and `LLM_TIMEOUT_MS` default is 90000.
- **Consequences:** The browser no longer holds a long generate request. Job state survives across polls in Neon. A crashed worker becomes `LLM_TIMEOUT` after the deadline. No extra broker. Polling is not rate-limited.
