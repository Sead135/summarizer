---
name: Meeting Summarizer
description: Quiet transcript composer for pasting a meeting recap and copying the result.
colors:
  canvas: "#f7f7f8"
  ink: "#353740"
  ink-muted: "#6e6e80"
  ink-subtle: "#707086"
  line: "rgb(0 0 0 / 0.1)"
  line-strong: "rgb(0 0 0 / 0.15)"
  primary: "#0d0d0d"
  primary-hover: "#2a2a2a"
  danger: "#991b1b"
  warn: "#92400e"
  surface: "#ffffff"
typography:
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.4286
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  reading:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.625
  control:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4286
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.333
rounded:
  md: "0.375rem"
  lg: "0.5rem"
  xl: "0.75rem"
  "2xl": "1rem"
  composer: "1.5rem"
spacing:
  2: "0.5rem"
  3: "0.75rem"
  4: "1rem"
  5: "1.25rem"
  6: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    typography: "{typography.title}"
    rounded: "{rounded.xl}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.surface}"
  button-primary-disabled:
    backgroundColor: "rgb(112 112 134 / 0.5)"
    textColor: "{colors.surface}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  button-copy:
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
  button-file:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
  composer:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.composer}"
    padding: "16px"
  textarea:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "8px"
  result-panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.2xl}"
    padding: "24px 20px"
  toast:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "12px 16px"
    width: "28rem"
---

# Design System: Meeting Summarizer

## Overview

**Creative North Star: "The Quiet Composer"**

This is a transcript tool that behaves like a chat composer. The first viewport is a near-white field, a small centered product name, and a white composer sitting in the lower half. The work is paste, process, wait, read, copy. Chrome stays out of the way.

The palette is almost entirely neutral: canvas, paper, charcoal, hairline. The only filled control is the near-black Process button. Type is a self-hosted workhorse sans at reading sizes. The result is a plain reading block with Summary and Tasks, not a poster.

Confirmed rejections for this world: teal gradient hero, kicker or eyebrow, card-heavy first screen, giant display title, marketing chrome.

**Key Characteristics:**
- Near-white canvas with charcoal ink and hairline borders
- One near-black filled control for Process
- Composer radius 24px; result and skeleton radius 16px
- Manrope at 12–16px; product name stays 14px semibold
- Result as a plain reading block with Copy

## Colors

Neutral paper-and-ink palette with one near-black action and two status hues for errors and empty-submit hints.

### Primary
- **Near-black** (`#0d0d0d`): Process fill, skip-link fill, focus-visible outline, selection tint at 12% opacity.
- **Soft charcoal** (`#2a2a2a`): Process hover fill.
- **Paper** (`#ffffff`): Label on Process and skip-link, as well as composer, result, skeleton, toast, and Repeat fill.

### Neutral
- **Canvas** (`#f7f7f8`): Page background; file-picker fill.
- **Charcoal ink** (`#353740`): Body text, headings, control labels.
- **Muted ink** (`#6e6e80`): Result reading copy, task metadata values, dropzone hint, toast body.
- **Subtle ink** (`#707086`): Placeholder, character counter at rest, cache label, assignee/deadline terms, toast dismiss.
- **Hairline** (`rgb(0 0 0 / 0.1)`): Default 1px borders and section rules.
- **Strong hairline** (`rgb(0 0 0 / 0.15)`): Dropzone border while dragging.

### Status
- **Danger** (`#991b1b`): Over-limit counter and file errors.
- **Warn** (`#92400e`): Empty-submit hint.

Hover washes on secondary controls are black at 3% (Repeat, Copy), 4% (file picker), or 5% (toast dismiss). Dropzone drag fill is black at 2%.

### Named Rules

**The One Fill Rule.** The Process button is the only near-black filled control on the working surface. Other actions stay hairline-bordered on paper or canvas.

## Typography

**Body Font:** Manrope (self-hosted woff2, latin / latin-ext / cyrillic / cyrillic-ext, weights 200–800), with `system-ui, sans-serif` fallback.

Manrope is the only UI face. There is no display cut and no mono in the working UI. The scale stays in a 12–16px band so the composer, not a headline, leads.

### Hierarchy
- **Title** (600, 0.875rem, 1.4286): Product name, result headings, toast title, Process label. Product name also uses tracking `-0.025em`.
- **Body** (400, 1rem, 1.625): Composer textarea.
- **Reading** (400, 0.9375rem, 1.625 on summary; default leading on empty-task copy): Summary, tasks, empty-task message.
- **Control** (500, 0.875rem, 1.4286): Repeat, Copy, file picker, skip-link.
- **Label** (400, 0.75rem, 1.333): Counter (`tabular-nums`), dropzone hint, cache label, empty hint (`font-medium` when shown).

### Named Rules

**The Quiet Scale Rule.** The largest working type is the 16px composer. Do not introduce a display title above the composer.

## Layout

Single column, `max-width` 48rem (`768px`), centered, full `100dvh`. Horizontal padding is 16px, then 24px from 40rem. Header padding is 24px top / 16px bottom, then 32px top from 40rem. The composer stack sits in the lower half (`justify-end`) with 24px bottom padding, then 40px from 40rem.

Stack gap between Repeat, skeleton or result, and composer is 16px. Composer inner padding is 12px, then 16px from 40rem. Form stack is 12px. Result panel padding is 16×20px, then 20×24px from 40rem. Toast max width is 28rem.

The only observed breakpoint is Tailwind `sm` at 40rem (640px). Density is Operate: one column, generous empty field above the composer, tight control groups inside it.

## Elevation & Depth

Mostly flat tonal layering: paper on canvas, separated by hairline. Composer carries a whisper shadow. Toast is the only lifted surface. Result and skeleton use border only, no shadow.

### Shadow Vocabulary
- **Composer whisper** (`0 1px 2px rgb(0 0 0 / 0.04)`): Resting composer.
- **Toast lift** (`0 4px 24px rgb(0 0 0 / 0.08)`): Error toast.
- **Focus ring** (`2px solid #0d0d0d`, offset `2px`): Keyboard `:focus-visible` on the page; the composer shell uses the same ring on `:focus-within`.

### Named Rules

**The Hairline First Rule.** Surfaces separate with a 1px hairline. Shadow is reserved for the composer whisper and the toast lift.

## Shapes

Corners step with role: 6px on skip-link, toast dismiss, and skeleton bars; 8px on Repeat, Copy, and file picker; 12px on Process, textarea, dropzone, and toast; 16px on result and skeleton; 24px on the composer shell.

Borders are 1px hairline. The dropzone uses a dashed hairline. The composer textarea has no border of its own; the shell carries the outline. Dividers inside composer and result are full-width hairline rules, not side bars.

## Components

### Process button
Near-black fill, white 14px semibold label, 12px corners, padding 10×20px, min-width 7.5rem. Hover fill `#2a2a2a` over 200ms. Disabled fill is subtle ink at 50% with `not-allowed` cursor. Label is «Обработать», or «Обработка…» while pending.

### Repeat and Copy
Hairline, 8px corners, 14px medium charcoal. Repeat sits above the result or skeleton, paper fill, padding 8×12px, hover black at 3%. Copy sits in the result header, padding 6×12px, same hover. Copied state swaps the label to «Скопировано» for 2s.

### File picker
Canvas fill, hairline, 8px corners, padding 6×12px, 14px medium. Hover black at 4%. Lives inside the dashed dropzone with the 12px muted hint.

### Composer
Signature shell: paper, 24px radius, hairline, whisper shadow. Textarea is borderless, 16px / 1.625, min-height 9rem then 11rem from 40rem, placeholder in subtle ink. Hairline rule above the counter row. Hide animation collapses max-height, fades, and translates 0.75rem down.

### Dropzone
12px radius, dashed hairline, 12px padding. Drag-active uses strong hairline and black at 2%. Disabled opacity 0.6.

### Result and skeleton
Paper, 16px radius, hairline, no shadow. Result header has a hairline bottom rule, 14px semibold title, optional 12px cache label, Copy. Summary is muted reading type. Tasks sit under a hairline top rule; titles are 15px medium charcoal; assignee and deadline stay muted with subtle terms. Skeleton bars use 6px radius and a 1.4s shimmer.

### Toast
Fixed top, paper, 12px radius, hairline, toast lift, padding 12×16px, max-width 28rem. Title 14px semibold; body 14px muted snug. Dismiss is 12px subtle, 6px corners. Enters with 200ms fade and 0.5rem rise. Auto-dismiss 6s.

### Skip link
Near-black fill, white 14px medium, 6px corners, padding 8×12px. Off-canvas until focused.

## Do's and Don'ts

### Do:
- **Do** keep the 48rem centered column, small 14px product name, and composer in the lower half of the first viewport.
- **Do** use Manrope for all working UI type, with `system-ui, sans-serif` only as fallback.
- **Do** keep Process as the only near-black filled control (`#0d0d0d`, hover `#2a2a2a`).
- **Do** separate paper surfaces with 1px hairline (`rgb(0 0 0 / 0.1)`).
- **Do** keep composer radius at 24px and result/skeleton radius at 16px.
- **Do** honor `prefers-reduced-motion` by collapsing animation and transition duration.
- **Do** keep keyboard `:focus-visible` as a 2px `#0d0d0d` outline with 2px offset.
- **Do** keep Russian control labels that name the action.

### Don't:
- **Don't** add a marketing hero, teal gradient field, kicker, eyebrow, or giant display title.
- **Don't** turn the first screen into a grid of equal cards.
- **Don't** introduce a second decorative accent beside the near-black Process fill.
- **Don't** put a drop shadow on the result or skeleton; those stay hairline-only.
- **Don't** set summary and empty-task copy in charcoal body size; those stay 15px muted. Task titles stay 15px medium charcoal.
- **Don't** invent a display or mono face for this Operate surface.
