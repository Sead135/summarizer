# API Contract

Base URL: `{VITE_API_URL}` (backend deployment). All bodies are JSON (`Content-Type: application/json; charset=utf-8`).

Changes to this contract require Orchestrator approval.

---

## `POST /api/summarize`

Accepts a meeting transcript. Returns a cached result immediately, or enqueues generation and returns a job id.

### Request

```json
{ "text": "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму." }
```

| Field | Type | Rules |
|-------|------|-------|
| `text` | string | Required. `text.trim().length` must be between 1 and 50000 (JS string length). |

Unknown fields are ignored.

### Response `200 OK` — cache hit

```json
{
  "summary": "Команда договорилась выпустить первую версию в пятницу.",
  "tasks": [
    { "title": "Подготовить макет", "assignee": "Аня", "deadline": null },
    { "title": "Проверить форму", "assignee": "Борис", "deadline": null }
  ],
  "cached": true
}
```

### Response `202 Accepted` — job queued

```json
{ "jobId": "2c1a0b7e-4d3f-4a91-9c2e-7b6f1d8a0e55", "status": "queued" }
```

If an identical transcript is already being processed (same cache key, job `queued` or `running`), the existing `jobId` is returned.

| Field | Type | Description |
|-------|------|-------------|
| `summary` | string | Non-empty summary in the transcript language. Present only on `200`. |
| `tasks` | `Task[]` | May be empty: means no tasks were discussed. Present only on `200`. |
| `tasks[].title` | string | Non-empty action description. |
| `tasks[].assignee` | string \| null | Person explicitly named for the task, otherwise `null`. |
| `tasks[].deadline` | string \| null | Deadline as stated in the meeting (free text, e.g. "до среды"), only if explicitly stated for this task, otherwise `null`. |
| `cached` | boolean | `true` if served from cache. Present only on `200`. |
| `jobId` | string | UUID of the generation job. Present only on `202`. |
| `status` | `"queued"` | Present only on `202`. |

TypeScript reference:

```ts
type Task = { title: string; assignee: string | null; deadline: string | null };
type SummarizeResponse = { summary: string; tasks: Task[]; cached: boolean };
type SummarizeAccepted = { jobId: string; status: 'queued' };
```

The original transcript is not stored. The worker keeps it only in memory for the duration of the job.

### Errors

All errors use one format:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Введите текст встречи." } }
```

`message` is user-facing (Russian) and safe to display as is.

| HTTP | `code` | When | Example `message` |
|------|--------|------|-------------------|
| 400 | `VALIDATION_ERROR` | Missing/non-string `text`, empty or whitespace-only, over 50000 chars, malformed JSON | "Введите текст встречи." / "Текст слишком длинный: максимум 50 000 символов." |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 256 KB | "Слишком большой запрос." |
| 429 | `RATE_LIMITED` | Per-IP limit exceeded. Response has `Retry-After` header (seconds). | "Слишком много запросов. Попробуйте через минуту." |
| 500 | `INTERNAL_ERROR` | Any unexpected error, including failure to enqueue the job | "Что-то пошло не так. Попробуйте ещё раз." |

LLM failures are **not** returned from `POST` on a cache miss. They appear later on the job status endpoint.

---

## `GET /api/summarize/jobs/:jobId`

Returns the current status of a generation job. Not rate-limited.

### Response `200 OK`

Pending:

```json
{ "status": "queued" }
```

```json
{ "status": "running" }
```

Done:

```json
{
  "status": "done",
  "summary": "Команда договорилась выпустить первую версию в пятницу.",
  "tasks": [
    { "title": "Подготовить макет", "assignee": "Аня", "deadline": null }
  ],
  "cached": false
}
```

Failed:

```json
{
  "status": "failed",
  "error": {
    "code": "LLM_TIMEOUT",
    "message": "Обработка заняла слишком много времени. Попробуйте ещё раз."
  }
}
```

| Field | Type | Description |
|-------|------|-------------|
| `status` | `"queued"` \| `"running"` \| `"done"` \| `"failed"` | Job state. |
| `summary`, `tasks`, `cached` | same as summarize result | Present only when `status` is `done`. `cached` is `false` for a job that just finished. |
| `error` | `{ code, message }` | Present only when `status` is `failed`. Same codes/messages as LLM/internal errors. |

A job that stays `queued` or `running` longer than the worker deadline is reported as `failed` with `LLM_TIMEOUT`.

### Errors

| HTTP | `code` | When | Example `message` |
|------|--------|------|-------------------|
| 404 | `JOB_NOT_FOUND` | Unknown `jobId` | "Задача не найдена." |
| 500 | `INTERNAL_ERROR` | Unexpected error | "Что-то пошло не так. Попробуйте ещё раз." |

Failed jobs use `LLM_ERROR`, `LLM_UNAVAILABLE`, `LLM_TIMEOUT`, or `INTERNAL_ERROR` with the same messages as before:

| `code` | Example `message` |
|--------|-------------------|
| `LLM_ERROR` | "Не удалось обработать текст. Попробуйте ещё раз." |
| `LLM_UNAVAILABLE` | "Сервис обработки временно недоступен. Попробуйте позже." |
| `LLM_TIMEOUT` | "Обработка заняла слишком много времени. Попробуйте ещё раз." |
| `INTERNAL_ERROR` | "Что-то пошло не так. Попробуйте ещё раз." |

---

## `GET /api/health`

Liveness check. Does not touch the DB or the LLM.

### Response `200 OK`

```json
{ "status": "ok" }
```

---

## CORS

- Allowed origins: `ALLOWED_ORIGINS` env (comma-separated).
- Allowed methods: `GET, POST, OPTIONS`.
- Allowed headers: `Content-Type`.
