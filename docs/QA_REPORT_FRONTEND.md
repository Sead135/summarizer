# QA-3 Frontend Verification Report

**Date:** 2026-12-18  
**Last retest:** 2026-12-18 (after LLM + ErrorState fixes)  
**Environment:** FE `http://127.0.0.1:5173` (Vite; CORS allows `localhost` and `127.0.0.1`), BE `http://localhost:3000`, `VITE_API_URL=http://localhost:3000`  
**Sources:** `docs/SPEC.md`, `docs/API_CONTRACT.md`, `docs/QA_SCENARIOS.md`

---

## 1. Commands executed

| Command | Result |
|---------|--------|
| `cd frontend && npm test` (initial + retest) | **PASS** — 4 files, 20 tests |
| `cd frontend && npm run build` (initial) | **PASS** — `tsc -b && vite build` |
| `curl http://localhost:3000/api/health` | **PASS** — `200` |
| `curl -X POST .../api/summarize` SPEC (retest) | **PASS** — `200`, 2 tasks, `deadline: null`, `cached: true` |
| Browser MCP (`cursor-ide-browser`) | Initial + retest UI scenarios |

**Fixtures (initial pass):** `docs/fixtures/valid.vtt`, `invalid.pdf`, `oversize.txt`, `keep.txt`

**Evidence (initial):** Mobile screenshot 375×812; CDP `Network.setBlockedURLs` for network error.  
**Evidence (retest):** Browser a11y snapshot on `127.0.0.1:5173` — SPEC result with «Из кэша», assignees Аня/Борис, no «Срок:»; NO_TASKS «На встрече не обсуждались задачи.»; error alert «Ошибка» + connectivity body.

---

## 2. Scenarios executed (QA-3 scope)

### Automated (component / integration)

| Scenario | ID | Result | Evidence |
|----------|-----|--------|----------|
| Empty submit hint, disabled over limit | QA-S-002, QA-S-006 | **PASS** | `SummarizeForm.test.tsx` |
| VTT strip, invalid type, oversize file | QA-S-010, QA-S-013, QA-S-014 | **PASS** | `SummarizeForm.test.tsx`, `transcriptFile.test.ts` |
| Loading skeleton + disabled submit | QA-S-017 | **PASS** | `App.test.tsx` |
| Summary + tasks; hide null assignee/deadline | QA-S-020, QA-S-024, QA-S-025 | **PASS** (mocked API) | `App.test.tsx` |
| Empty tasks message | QA-S-021, QA-S-023 | **PASS** (mocked API) | `App.test.tsx` |
| API error + Retry preserves text | QA-S-018 | **PASS** (mocked API) | `App.test.tsx` |
| API client error parsing | QA-S-033+ (client) | **PASS** | `summarize.test.ts` |

### Browser (live backend)

| Scenario | ID | Result | Notes |
|----------|-----|--------|-------|
| Empty submit: hint, no result | QA-S-002 | **PASS** | Initial pass |
| Whitespace-only submit | QA-S-003 | **PASS** | Initial pass |
| Loading: disabled controls + «Обработка…» | QA-S-017 | **PASS** (partial) | Initial; skeleton in unit test |
| **SPEC happy path** | **QA-S-020**, AC-1 | **PASS** (retest) | Summary + 2 tasks; **Исполнитель:** Аня / Борис; no deadline in UI; **Из кэша** on 1st/2nd submit |
| **No-tasks transcript** | **QA-S-021** | **PASS** (retest) | Summary present; «На встрече не обсуждались задачи.» |
| Network failure + Retry + text kept | QA-S-019 | **PASS** | Initial pass |
| **ErrorState heading** | DEF-002 | **PASS** (retest) | `role=alert`: title **«Ошибка»**, body connectivity fallback |
| VTT upload strips timestamps | QA-S-010 | **PASS** | Initial pass |
| Invalid PDF / oversize keeps text | QA-S-013, QA-S-014 | **PASS** | Initial pass |
| Mobile ~375px layout | QA-S-054 | **PASS** | Initial pass |
| Keyboard-only flow | QA-S-056 | **NOT RUN** | — |
| CORS from `127.0.0.1:5173` | QA-S-044 (FE angle) | **PASS** (retest) | Full submit flow succeeds on `127.0.0.1` origin |

---

## 3. Pass / fail summary

| Area | Passed | Failed | Blocked / partial |
|------|--------|--------|-------------------|
| `npm test` | 20 | 0 | — |
| `npm run build` | 1 | 0 | — |
| Browser (QA-3 in-scope) | 11 | 0 | 2 not run (keyboard, optional drag-drop) |

---

## 4. Defects

### DEF-001 — **Closed (verified fixed, retest 2026-12-18)**

- **Severity:** High (was)
- **Resolution:** Backend LLM returns `200` for SPEC example; browser E2E happy path and no-tasks pass.
- **Retest evidence:** `curl` `200` with two tasks; browser QA-S-020 / QA-S-021 pass on `127.0.0.1:5173`.

### DEF-002 — **Closed (verified fixed, retest 2026-12-18)**

- **Severity:** Low (was)
- **Resolution:** `ErrorState.tsx` heading is **«Ошибка»** (code review + browser with blocked API).
- **Retest evidence:** Snapshot shows `name: Ошибка` in alert with «Не удалось связаться с сервером…».

**Open defects:** none from QA-3 scope.

---

## 5. Regression / remaining risks

- **Keyboard-only flow (QA-S-056)** not executed in browser.
- **Drag-and-drop upload (QA-S-060)** not exercised (programmatic file input only in initial pass).
- **Loading skeleton** in browser still mostly validated via unit tests (cached responses are fast).
- **Rate limit (429)** UI message not re-tested in this retest (low risk; contract covered in API QA).
- **English transcript / prompt injection** not in QA-3 retest scope (covered elsewhere in `QA_SCENARIOS.md`).

---

## 6. QA-3 acceptance

| Criterion | Status |
|-----------|--------|
| Run `frontend` tests | **Met** |
| Build (initial run) | **Met** |
| Browser: empty, loading, file upload, file errors, network error + Retry | **Met** |
| Browser: happy path + no-tasks with real backend | **Met** (retest) |
| Cache badge on repeat submit | **Met** (retest — «Из кэша») |
| Defects tracked | **Met** — DEF-001 / DEF-002 closed |

**Overall:** QA-3 **acceptance met** as of retest 2026-12-18 after LLM fix and ErrorState heading update.