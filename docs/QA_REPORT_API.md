# QA-2 API Verification Report

**Last updated:** 2026-12-18 (retest after DEF-001 / DEF-002 / DEF-003 fixes)  
**Environment:** Backend `http://localhost:3000`; `OPENROUTER_MODEL=deepseek/deepseek-chat`; `ALLOWED_ORIGINS`: `http://localhost:5173`, `http://127.0.0.1:5173`  
**Author:** QA agent  
**References:** `docs/QA_SCENARIOS.md` §4, `docs/API_CONTRACT.md`

---

## 1. Automated tests (retest)

| Command | Result |
|---------|--------|
| `cd backend && npm test` | **PASS** — 8 suites, **33** tests (includes `maps provider 404 to LLM_UNAVAILABLE`) |
| `cd backend && npm run build` | **PASS** (initial QA-2 run) |
| `cd backend && npm run lint` | **PASS** (initial QA-2 run) |

E2E (mocked LLM/DB) covers validation, 413, 429 mock, error shapes, CORS preflight. Live OpenRouter exercised only in manual §2.

---

## 2. Manual API scenarios (retest)

| ID | Summary | Result | Notes |
|----|---------|--------|-------|
| QA-S-050 | `GET /api/health` | **PASS** | `200` `{"status":"ok"}` |
| QA-S-030 | Happy path SPEC example | **PASS** | `200`; 2 tasks; assignees Аня/Борис |
| QA-S-020 / AC-1 | Tasks/deadlines on SPEC | **PASS** | Both tasks `deadline: null` (Friday release not on tasks) |
| QA-S-031 | Cache on repeat | **PASS** | Second `POST` identical body: `cached: true`; same `summary`/`tasks` (cache already warm from prior run; first retest call also `cached: true`) |
| QA-S-033 | Missing `text` | **PASS** | `400` `VALIDATION_ERROR` |
| QA-S-035 | Whitespace `text` | **PASS** | `400`, «Введите текст встречи.» |
| QA-S-034 | `text` not string | **PASS** (initial run) | `400` `VALIDATION_ERROR` |
| QA-S-038 | 50 001 chars | **PASS** (initial run) | `400`, length message |
| QA-S-039 | Malformed JSON | **PASS** (initial run) | `400`, «Некорректный формат запроса.» |
| QA-S-040 | Body &gt; 256 KB | **PASS** (initial run) | `413` `PAYLOAD_TOO_LARGE` |
| QA-S-021 | No-tasks meeting | **PASS** | English transcript → `tasks: []`, non-empty English `summary` |
| QA-S-027 | English transcript | **PASS** | Same request as no-tasks check |
| QA-S-036 / QA-S-037 | 49 999 / 50 000 | **SKIP** | Not re-run (LLM cost/latency); validation bounds covered by QA-S-038 |
| QA-S-041 | Unknown fields ignored | **SKIP** | Not re-run |
| QA-S-042 / QA-S-043 | Rate limit live | **SKIP** | Default `RATE_LIMIT_MAX=10`; not exercised to avoid quota burn |
| QA-S-044 | CORS preflight `localhost:5173` | **PASS** | `204`; `Access-Control-Allow-Origin: http://localhost:5173` |
| QA-S-044b | CORS preflight `127.0.0.1:5173` | **PASS** | `204`; `Access-Control-Allow-Origin: http://127.0.0.1:5173` |
| QA-S-045 | CORS foreign origin | **PASS** | `OPTIONS` `http://evil.example` → `404`; no `Access-Control-Allow-Origin` |
| QA-S-053 | No leak in error bodies | **PASS** | 4xx responses match contract shape |

---

## 3. Defects — status

### DEF-001 — **FIXED** (verified retest)

| Field | Value |
|-------|--------|
| **Severity** | Critical (was) |
| **Fix** | `OPENROUTER_MODEL` → `deepseek/deepseek-chat` |
| **Retest** | `POST /api/summarize` with SPEC example → `200`, two tasks, `deadline: null` on each |
| **Closed** | 2026-12-18 |

---

### DEF-003 — **FIXED** (verified retest)

| Field | Value |
|-------|--------|
| **Severity** | High (was) |
| **Fix** | `ALLOWED_ORIGINS` includes both `http://localhost:5173` and `http://127.0.0.1:5173` |
| **Retest** | Preflight for both origins → `204` with matching `Access-Control-Allow-Origin` |
| **Closed** | 2026-12-18 |

---

### DEF-002 — **FIXED** (code + unit test; live 404 not re-fired)

| Field | Value |
|-------|--------|
| **Severity** | Low (was) |
| **Fix** | Provider HTTP `404` → `503` `LLM_UNAVAILABLE` in `LlmService.mapToAppError` |
| **Retest** | `llm.service.spec.ts`: `maps provider 404 to LLM_UNAVAILABLE` passes in `npm test` |
| **Note** | Did not point live API at a dead model slug (quota / noise) |
| **Closed** | 2026-12-18 |

---

## 4. Remaining risks

- **Rate limiting (QA-S-042)** — not validated on live API; covered by unit/e2e mocks only.
- **Cache cold path** — retest saw `cached: true` on first call (warm DB); cold `cached: false` → `true` transition not re-executed this session (reported fixed by Lead on SPEC repeat earlier).
- **Prompt injection, 49 999/50 000 live LLM, 413** — not re-run in retest pass (unchanged from initial QA-2 where applicable).
- **Paid model** — `deepseek/deepseek-chat` uses OpenRouter credits; free default slugs may 404 (ops/config risk).

---

## 5. QA-2 acceptance

| Criterion | Status |
|-----------|--------|
| Backend `npm test` | **Met** |
| Live: health, SPEC (deadlines null), cache hit, validation, CORS (both dev origins), foreign denied | **Met** |
| Optional LLM scenario (English / no-tasks) | **Met** (single request: empty `tasks`, English `summary`) |
| Defect report with open/fixed status | **Met** |

**Overall QA-2:** **MET** (2026-12-18 retest). Open items are documented risks (rate limit live, optional scenarios), not blockers for API verification scope.