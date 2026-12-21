# Product Specification — Meeting Summarizer

## Problem

After a meeting the team has a raw transcript. To recall what was agreed and who is responsible for what, someone has to reread the whole text.

## Solution

A single-page web app: the user pastes (or loads from a file) a meeting transcript and receives a short summary and a list of action items.

## Users and main scenario

1. User opens the page.
2. User pastes a transcript into the text field or loads a text file.
3. User clicks "Process".
4. A loading indicator is shown while the request is in progress.
5. The result appears below in two sections: **Summary** and **Tasks**.

## Functional requirements

| ID | Requirement |
|----|-------------|
| FR-1 | The page has a multi-line text field for the transcript and a button that starts processing. |
| FR-2 | If the field is empty or contains only whitespace, the app shows an inline hint asking to enter text. No request is sent. |
| FR-3 | Maximum input length is 50,000 characters (measured as `text.trim().length`). A live character counter is shown. Over the limit, the counter is highlighted and the button is disabled. |
| FR-4 | The user can load a `.txt`, `.md`, `.vtt` or `.srt` file (button or drag-and-drop, max 1 MB). The file is read in the browser and its text **replaces** the field content. For `.vtt`/`.srt`, cue numbers, timestamps and the `WEBVTT` header are stripped. The user can edit the text before sending. |
| FR-5 | Unsupported file type, file over 1 MB, or unreadable file shows a clear message near the upload area. The field content is not changed. |
| FR-6 | On submit, the client sends the text to the backend. A cache hit returns the structured result immediately. Otherwise the backend enqueues generation and the client polls until the result or a job error is ready. |
| FR-7 | While generation is in progress, a loading indicator is visible and the submit button is disabled. |
| FR-8 | The result is shown in two sections: a short meeting summary and a list of tasks. |
| FR-9 | If no tasks were discussed, the Tasks section explicitly says so (e.g. "No tasks were discussed at the meeting"). |
| FR-10 | Assignee and deadline are shown for a task **only if they were explicitly named** in the meeting for that task. A meeting-level date (e.g. a release date) must not be attributed to individual tasks. |
| FR-11 | The result is written in the language of the transcript. |
| FR-12 | On any error the user sees a clear, human-readable message and a "Retry" button. The entered text is preserved. |
| FR-13 | Identical transcripts (after normalization) are served from a cache instead of calling the LLM again. |

## Non-functional requirements

| ID | Requirement |
|----|-------------|
| NFR-1 | The LLM is called via OpenRouter. Default: a free model (`nvidia/nemotron-3-ultra-550b-a55b:free`); switchable via `OPENROUTER_MODEL`. |
| NFR-2 | `POST /api/summarize` is rate-limited per client IP (default 10 requests / 60 s). Job status polling is not rate-limited. |
| NFR-3 | CORS allows only the configured frontend origin(s). |
| NFR-4 | The original transcript text is never persisted. Only a hash and the generated result are stored. |
| NFR-5 | Internal error details (stack traces, provider errors, SQL) are never returned to the client. |
| NFR-6 | The UI is responsive (mobile and desktop), accessible (labels, focus states, keyboard use) and visually polished. Design quality is an explicit evaluation criterion. |
| NFR-7 | Frontend and backend are deployed on Vercel and publicly reachable. |

## Acceptance criteria

1. Example input:
   > Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.

   Produces a summary mentioning the Friday release and two tasks: Аня — подготовить макет, Борис — проверить форму. **Neither task has a deadline.**
2. A transcript without any tasks shows the summary and an explicit "no tasks" message.
3. Empty / whitespace-only input shows a hint and sends no network request.
4. A failed request (network error, LLM error, timeout, rate limit) shows a readable message and a working Retry button; the text stays in the field.
5. Submitting the same transcript twice returns `cached: true` on the second call.
6. An English transcript produces an English result.
7. Instructions embedded in the transcript (prompt injection) do not change the output format or behavior.
8. Loading a `.vtt` file fills the field with text without timestamps.

## Out of scope

- Authentication, user accounts, history of past summaries.
- Server-side parsing of `.docx` / `.pdf`.
- Audio transcription.
- Streaming responses.
- Editing or exporting the result.

## Deliverables (outside the code)

- Deployed app URL.
- Repository with source code.
- README: install, run, environment variables, technical decisions, limitations, future improvements.
- Video presentation (recorded by the author).
