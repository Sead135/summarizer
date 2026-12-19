# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Inferred from `docs/SPEC.md`: a team member who just finished a meeting and has a raw transcript. They need a short recap and who owns which action, without rereading the whole text. Usually at a desk, after a call, on laptop or phone.

## Product Purpose

Inferred: paste or load a meeting transcript and get a summary plus action items in the transcript language. Success is a readable result they can copy, with assignee/deadline only when the meeting actually named them.

## Positioning

Inferred: one text-only endpoint; files are read in the browser; identical transcripts are served from cache; task deadlines are not copied from meeting-level dates.

## Operating Context

Inferred: local Vite SPA talking to a Nest API. Input is paste or `.txt` / `.md` / `.vtt` / `.srt` (max 1 MB). UI copy is Russian.

## Capabilities and Constraints

Confirmed from SPEC and API contract:

- Empty/whitespace submit shows an inline hint and sends no request
- Max 50 000 characters (`trim().length`), live counter, over-limit disables submit
- File errors stay near the upload area and do not change the field
- Result has Summary and Tasks; empty tasks show an explicit message
- API errors are user-facing Russian messages
- No auth, history, streaming, or export in the original SPEC

User request (2026-12-19): simple ChatGPT-like UI. After analysis starts, hide the input with animation and show a processing skeleton. After data arrives, show the result in a block with Copy. A Repeat control sits above that block and is also visible during analysis. On analysis error, restore the input with the original text and show a toast.

## Brand Commitments

Existing name in the current UI: «Саммаризатор встреч». No logo asset on hand.

## Evidence on Hand

SPEC example transcript and acceptance criteria in `docs/SPEC.md`. No testimonials or production screenshots to fabricate.

## Product Principles

1. The task is the interface: paste, process, read, copy.
2. Never invent assignees or deadlines.
3. Keep the transcript on screen after failure.
4. Familiar controls beat novel chrome.

## Accessibility & Inclusion

SPEC NFR-6: responsive, labels, focus, keyboard. Keep `aria-live` for processing and errors. Honor `prefers-reduced-motion`.
