# API Contract

Base URL: `{VITE_API_URL}` (backend deployment). All bodies are JSON (`Content-Type: application/json; charset=utf-8`).

Changes to this contract require Orchestrator approval.

---

## `POST /api/summarize`

Generates a meeting summary and task list from a transcript.

### Request

```json
{ "text": "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму." }
```

| Field | Type | Rules |
|-------|------|-------|
| `text` | string | Required. `text.trim().length` must be between 1 and 50000 (JS string length). |

Unknown fields are ignored.

### Response `200 OK`

```json
{
  "summary": "Команда договорилась выпустить первую версию в пятницу.",
  "tasks": [
    { "title": "Подготовить макет", "assignee": "Аня", "deadline": null },
    { "title": "Проверить форму", "assignee": "Борис", "deadline": null }
  ],
  "cached": false
}
```

| Field | Type | Description |
|-------|------|-------------|
| `summary` | string | Non-empty summary in the transcript language. |
| `tasks` | `Task[]` | May be empty: means no tasks were discussed. |
| `tasks[].title` | string | Non-empty action description. |
| `tasks[].assignee` | string \| null | Person explicitly named for the task, otherwise `null`. |
| `tasks[].deadline` | string \| null | Deadline as stated in the meeting (free text, e.g. "до среды"), only if explicitly stated for this task, otherwise `null`. |
| `cached` | boolean | `true` if served from cache. |

TypeScript reference:

```ts
type Task = { title: string; assignee: string | null; deadline: string | null };
type SummarizeResponse = { summary: string; tasks: Task[]; cached: boolean };
```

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
| 502 | `LLM_ERROR` | Model returned an error or invalid output after retry | "Не удалось обработать текст. Попробуйте ещё раз." |
| 503 | `LLM_UNAVAILABLE` | Provider rate limit / model unavailable | "Сервис обработки временно недоступен. Попробуйте позже." |
| 504 | `LLM_TIMEOUT` | LLM deadline exceeded | "Обработка заняла слишком много времени. Попробуйте ещё раз." |
| 500 | `INTERNAL_ERROR` | Any unexpected error | "Что-то пошло не так. Попробуйте ещё раз." |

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
