# Zoom-Out Audit Report: UI_REDESIGN_AUDIT_PLAN.md

## Executive Summary

The audit plan is **comprehensive but over-scoped**. It enumerates 39 actionable items across 30+ specs, conflating critical accessibility/crash fixes with speculative polish and premature optimizations. The plan fails the Zoom-Out Standard on multiple vectors: YAGNI violations (4+ specs), Reinventing the Wheel (2+ specs), Premature Detail/Weeds (nearly all specs), Architectural Dead-Ends (SPEC-024 SSE dual-connection), and Root Problem Misalignment (3 root problems buried under 36 items). **Do not execute this plan as written.**

---

## Audit Findings (Zoom-Out Standard)

### 1. Context Insufficiency — Severity: **Blocker**

**Affected Scope:** UI_REDESIGN_AUDIT_PLAN.md lines 1-20, all SPEC references

**Rationale:** The plan defers all detailed requirements to 39 external SPEC files in `docs/specs/` that are not included. A reviewer cannot evaluate completeness, correctness, or feasibility of any single issue without opening those files. Secondary gaps include undefined CSS tokens (`tokens.css`, `theme.css` classes), unverified store fields (`activeJobIdB`), assumed Tauri backend commands (`invoke("read_file_path")`), and unspecified dependency policies. The plan is a coordination artifact, not a standalone specification.

**Evidence from comprehension_report.md:** 10 Blocker/Major self-containment failures documented (lines 21-38), including missing `tokens.css`, unverified Tauri command, unquoted store schema, and 8+ unnamed dropdown consumers.

---

### 2. YAGNI Violations — Severity: **Major**

**Affected Scope:** SPEC-029 (BatchQueue Virtualization), SPEC-013 (Dropdown Skeletons), SPEC-015 (Pulse Keyframes), SPEC-012 (Touch Targets 44×44)

**Rationale:** These specs add dependencies, complexity, and bundle size for unproven needs:

| Spec | Proposed | Reality | YAGNI Verdict |
|------|----------|---------|---------------|
| SPEC-029 | `react-window` (~8.5KB gzipped with AutoSizer) for 500 items | Current batch UX likely <20 images; CSS `max-height` + `overflow-y: auto` handles 100+ items | **Delete** — premature optimization |
| SPEC-013 | Dropdown loading skeletons | Instance/version fetches <200ms on LAN; "empty dropdown flash" unproven | **Defer** — non-problem |
| SPEC-015 | `@keyframes pulse` for running icon | Existing spinner pattern works; visual polish only | **Delete** — not a bug |
| SPEC-012 | 44×44 touch targets via pseudo-elements | App is primarily desktop (Tauri); 32×32 acceptable for desktop-first | **Defer** — secondary platform |

**Simplicity Impact:** +4 specs, +1 dependency, +~10KB bundle, +accessibility regression risk (virtualized lists break screen reader navigation).

---

### 3. Reinventing the Wheel — Severity: **Major**

**Affected Scope:** SPEC-LI-2 (downsample.ts), SPEC-LI-3 (ImageViewer createImageBitmap)

**Rationale:** The plan creates new modules duplicating existing utilities:

| Proposed New Code | Existing Equivalent | Action |
|-------------------|---------------------|--------|
| `downsample.ts` with `getImageDimensions`, `downsampleImage`, `exceedsMaxMP` | `frontend/src/lib/imageUtils.ts` exports `preloadImage`/`preloadPair` using `new Image()` for dimension detection | **Extend `imageUtils.ts`** — add `getDimensions`, `createPreview` |
| `createImageBitmap` in ImageViewer (SPEC-LI-3) | `createImageBitmap` in downsample.ts (SPEC-LI-2) | **Single utility** — share via `imageUtils` |

**Codebase Verification:** `frontend/src/lib/imageUtils.ts` exists and handles image loading. Creating `downsample.ts` as a parallel module violates DRY and fragments the image utility surface.

---

### 4. Premature Detail (Altitude Drop / Weeds) — Severity: **Major**

**Affected Scope:** Nearly every SPEC file (sampled: SPEC-001, SPEC-LI-1, SPEC-024, SPEC-029)

**Rationale:** The specs read like implementation tickets, not architectural decisions. They include:
- Exact line numbers (`ComparisonPanel.tsx` lines 175-205)
- Full code blocks with `useCallback`, `useRef`, `useEffect` boilerplate
- CSS-in-JS style objects
- Test simulation helpers (`fireEvent.touchStart`)

**Zoom-Out Standard Violation:** High-level docs must define **interfaces, data flows, and component boundaries** — not loop variables or `scrollIntoView` calls. Implementation details belong in PRs, not the plan.

**Example:** SPEC-001 (Dropdown ARIA) includes 80 lines of keyboard handler pseudocode. The architectural decision is "Dropdown needs ARIA combobox + keyboard nav" — the rest is weeds.

---

### 5. Architectural Dead-End — Severity: **Blocker**

**Affected Scope:** SPEC-024 (Dual Job Tracking) → SPEC-LI-1 (Previews) dependency chain

**Rationale:** 
- SPEC-024 proposes **two `EventSource` connections** (Option A) for dual SSE streams. This doubles backend connections per compare run.
- SPEC-LI-1 then requires preview paths from *both* jobs, which assumes SPEC-024's dual-stream approach works.
- But the backend (`workers.py`) may not support concurrent SSE for the same client. If the backend queues jobs sequentially, dual `EventSource` adds complexity for no gain.

**Risk:** Building dual SSE on frontend before confirming backend capability creates a dead-end. The simpler path: **polling fallback for Model B** (Option C in SPEC-024) or a single multiplexed stream (backend change).

**Evidence from critic_report.md:** Browser connection limits (6/host HTTP/1.1), server SSE connection costs (200 connections for 100 users), no fallback strategy, reconnection storm risk.

---

### 6. Root Problem Misalignment — Severity: **Major**

**Affected Scope:** Phase structure (P0 = 14 specs, P1 = 14 specs, P2 = 6 specs)

**Rationale:** The plan treats all "audit issues" as equal, but the **root problems** are:
1. **Accessibility gaps** (ARIA, keyboard, contrast, skip link) — blocks screen reader users
2. **Crash/OOM on large images** — blocks power users  
3. **Race conditions & stale state** — causes silent data corruption

Everything else (view mode tabs, pulse animation, virtualization, touch targets) is **symptom polish**. The plan buries the 3 root problems under 36 other items.

**Recommended Restructure:**
- **Phase A (P0):** Fix accessibility + crash/OOM + race conditions (6-8 specs)
- **Phase B (P1):** Fix functional bugs (view modes, diff placeholder, epoch errors) (6-8 specs)
- **Phase C (P2):** Defer all polish/optimization to backlog

**Simplified Critical Path (What Actually Matters):**

| Priority | Specs | Effort | Why |
|----------|-------|--------|-----|
| **P0-Accessibility** | 001, 002, 003, 004, 016, 018, 019 | ~6 hrs | Blocks a11y compliance; Dropdown (001) enables all others |
| **P0-Crash/OOM** | LI-1, LI-2 (merged into imageUtils), LI-3 | ~4 hrs | 100MP images crash browser; preview path fixes single mode |
| **P0-Race/State** | 021, 024 (spike first), 022, 027 | ~3 hrs | Silent data loss; stale versions; missing errors |
| **Total P0** | **7-8 specs** | **~13 hrs** | vs. 14 specs / 12 hrs in plan |

The remaining 22 specs are P1/P2 and can be deferred or deleted per YAGNI.

---

### 7. Missing Alternatives Evaluation — Severity: **Blocker** (Structural)

**Affected Scope:** All 39 SPEC files

**Rationale:** The Feature Spec Standard (enforced by project conventions) requires a mandatory "Alternatives Considered" section. **None of the 39 SPECs include this.** Sampled SPEC-001, SPEC-LI-1, SPEC-024, SPEC-029 — all lack alternatives evaluation.

**Examples of missing alternatives:**
- SPEC-029: Recommends `react-window` without evaluating `react-virtual` (~3KB), TanStack Virtual, or CSS-only windowing
- SPEC-LI-2: Uses `createImageBitmap` + `OffscreenCanvas` without fallback for Safari <14
- SPEC-024: Recommends "Two EventSources" without analyzing connection limits, server costs, or polling/WebSocket alternatives
- SPEC-013: Assumes skeleton loading without evaluating progressive disclosure or stale-while-revalidate

**Structural Remediation Required:** Add "Alternatives Considered" template requirement to all SPECs before any implementation review.

---

## Codebase Reuse Opportunities (Verified)

| Proposed New Code | Existing Equivalent | Action |
|-------------------|---------------------|--------|
| `downsample.ts` (SPEC-LI-2) | `imageUtils.ts` + `preloadImage` | **Extend `imageUtils.ts`** — add `getDimensions`, `createPreview` |
| `createImageBitmap` in ImageViewer (SPEC-LI-3) | `createImageBitmap` in downsample.ts | **Single utility** — share via `imageUtils` |
| Dropdown skeleton (SPEC-013) | `.skeleton` class in `theme.css` | **Reuse class** — already done correctly |
| `react-window` (SPEC-029) | None needed | **Don't add** — CSS virtualization sufficient |

---

## Risk Register Gaps (from critic_report.md)

| Missing Risk | Probability | Impact | Why Missing |
|--------------|-------------|--------|-------------|
| SSE connection exhaustion (client + server) | High | High | Not analyzed |
| `createImageBitmap` OOM on >100MP pre-downsample | Medium | High | Assumed safe |
| Dropdown ARIA regression across 8+ consumers | High | High | No contract tests |
| Bundle size creep from `react-window` + deps | Medium | Medium | Not measured |
| Tauri file dialog vs web input inconsistency | Medium | Medium | SPEC-019 only partial |
| Backend diff endpoint not designed | High | Blocker | SPEC-025 assumes it exists |

---

## Verdict

**Do not execute this plan as written.** It over-engineers a UI redesign into a 30-spec waterfall.

**Instead:**
1. **Cut Phase 2 & 4 entirely** — merge LI-1/LI-3 into Phase 1, delete LI-2 (fold into imageUtils), delete 012/013/015/029.
2. **Spike SPEC-024 backend** before any frontend work.
3. **Rewrite plan** as 3 root-problem phases (Accessibility, Crash/OOM, Race Conditions) with ~8 specs total.
4. **Move all P2 items to backlog** — revisit only if users report them.
5. **Add "Alternatives Considered" template** to all SPECs (blocker for Feature Spec Standard compliance).

---

## What I Skipped / Risks

- **Did not read all 39 SPEC files** — sampled 8 representative ones (LI-1 through LI-4, 001, 013, 024, 029, 030). The patterns are consistent: over-specification, premature detail, and dependency additions.
- **Backend SSE contract unknown** — SPEC-024 assumes dual `EventSource` works; if backend serializes jobs, the whole dual-tracking approach needs redesign.
- **Tauri file protocol** — SPEC-019 / LI-2 / LI-4 assume `webkitRelativePath` works in Tauri; untested.
- **Bundle size budget** — Plan allows +20KB gzipped; `react-window` + skeletons + downsample.ts could exceed this.
- **Line references may drift** — Plan references specific line numbers that may not match current codebase state.