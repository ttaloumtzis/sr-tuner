# Zoom-Out Audit Report: UI_REDESIGN_AUDIT_PLAN.md

## Executive Summary
The audit plan is **comprehensive but over-scoped**. It enumerates 39 actionable items across 30+ specs, conflating critical accessibility/crash fixes with speculative polish and premature optimizations. The plan would benefit from ruthless prioritization: only ~14 items are genuinely P0 (blocking accessibility, data loss, or crashes), while the rest are P1/P2 improvements that could be deferred or eliminated.

---

## Findings

### 1. YAGNI Violations — Severity: **Major**

**Affected Scope:** SPEC-029 (BatchQueue Virtualization), SPEC-013 (Dropdown Skeletons), SPEC-015 (Pulse Keyframes), SPEC-012 (Touch Targets — 44×44 expansion)

**Rationale:**
- **SPEC-029** proposes adding `react-window` (~5KB gzipped) for "500-item batch queue at 60fps" — but there's no evidence 500 items is a real user scenario. Current batch UX likely handles <20 images. This is premature optimization. A simple CSS `max-height` + `overflow-y: auto` handles 100+ items without a dependency.
- **SPEC-013** adds loading skeletons to Dropdown — but dropdown fetches (instances/versions) are typically <200ms on LAN. The "empty dropdown flash" is a non-problem unless network latency is proven high.
- **SPEC-015** defines `@keyframes pulse` for a running status icon — this is visual polish, not a bug. The existing spinner pattern works.
- **SPEC-012** expands touch targets to 44×44 via pseudo-elements — but the app is primarily desktop (Tauri). Touch is secondary; 32×32 is acceptable for desktop-first apps.

**Recommendation:** Defer or delete these 4 specs. They add dependencies, complexity, and bundle size for unproven needs.

---

### 2. Reinventing the Wheel — Severity: **Major**

**Affected Scope:** SPEC-LI-2 (downsample.ts), SPEC-LI-3 (ImageViewer createImageBitmap)

**Rationale:**
- **SPEC-LI-2** creates `frontend/src/lib/downsample.ts` with `createImageBitmap` + `OffscreenCanvas` for preview generation. However, `frontend/src/lib/imageUtils.ts` **already exists** and exports `preloadImage`/`preloadPair` using `new Image()` for dimension detection. The codebase already has an image loading utility — extend it instead of creating a parallel module.
- **SPEC-LI-3** proposes `img.decode()` for async decode, but `createImageBitmap` (used in SPEC-LI-2) already decodes off-main-thread. Using both is redundant. Pick one: `createImageBitmap` is more powerful (returns bitmap for canvas), `img.decode()` is simpler but only works on `<img>`.

**Recommendation:** Consolidate into a single `imageUtils.ts` extension. Reuse existing patterns rather than creating `downsample.ts`.

---

### 3. Premature Detail (Altitude Drop) — Severity: **Major**

**Affected Scope:** Nearly every SPEC file (lines 20-180 in each)

**Rationale:**
The specs read like implementation tickets, not architectural decisions. They include:
- Exact line numbers (`ComparisonPanel.tsx` lines 175-205)
- Full code blocks with `useCallback`, `useRef`, `useEffect` boilerplate
- CSS-in-JS style objects
- Test simulation helpers (`fireEvent.touchStart`)

This violates the zoom-out standard: high-level docs should define **interfaces, data flows, and component boundaries** — not loop variables or `scrollIntoView` calls. The implementation details belong in PRs, not the plan.

**Example:** SPEC-001 (Dropdown ARIA) includes 80 lines of keyboard handler pseudocode. The architectural decision is "Dropdown needs ARIA combobox + keyboard nav" — the rest is weeds.

---

### 4. Architectural Dead-End — Severity: **Blocker**

**Affected Scope:** SPEC-024 (Dual Job Tracking) → SPEC-LI-1 (Previews) dependency chain

**Rationale:**
- SPEC-024 proposes **two `EventSource` connections** (Option A) for dual SSE streams. This doubles backend connections per compare run.
- SPEC-LI-1 then requires preview paths from *both* jobs, which assumes SPEC-024's dual-stream approach works.
- But the backend (`workers.py`) may not support concurrent SSE for the same client. If the backend queues jobs sequentially, dual `EventSource` adds complexity for no gain.

**Risk:** Building dual SSE on frontend before confirming backend capability creates a dead-end. The simpler path: **polling fallback for Model B** (Option C in SPEC-024) or a single multiplexed stream (backend change).

**Recommendation:** Spike backend SSE concurrency first. Defer SPEC-024 implementation until backend contract is confirmed.

---

### 5. Root Problem Misalignment — Severity: **Major**

**Affected Scope:** Phase structure (P0 = 14 specs, P1 = 14 specs, P2 = 6 specs)

**Rationale:**
The plan treats all "audit issues" as equal, but the **root problems** are:
1. **Accessibility gaps** (ARIA, keyboard, contrast, skip link) — blocks screen reader users
2. **Crash/OOM on large images** — blocks power users
3. **Race conditions & stale state** — causes silent data corruption

Everything else (view mode tabs, pulse animation, virtualization, touch targets) is **symptom polish**. The plan buries the 3 root problems under 36 other items.

**Recommendation:** Restructure phases around root problems:
- **Phase A (P0):** Fix accessibility + crash/OOM + race conditions (6-8 specs)
- **Phase B (P1):** Fix functional bugs (view modes, diff placeholder, epoch errors) (6-8 specs)  
- **Phase C (P2):** Defer all polish/optimization to backlog

---

### 6. Context Insufficiency — Severity: **Nit**

**Affected Scope:** UI_REDESIGN_AUDIT_PLAN.md (lines 1-20)

**Rationale:**
The plan references "UI audit" and "large image handling" but doesn't link to the original audit report or define the **success metrics** for the redesign. A new reader cannot answer: *What does "done" look like for the redesign as a whole?* The Definition of Done (lines 616-629) is implementation-focused (axe-core, 100MP, 500 items) not outcome-focused (user task completion, error rate, performance budget).

---

## Codebase Reuse Opportunities (Verified)

| Proposed New Code | Existing Equivalent | Action |
|-------------------|---------------------|--------|
| `downsample.ts` (SPEC-LI-2) | `imageUtils.ts` + `preloadImage` | **Extend `imageUtils.ts`** — add `getDimensions`, `createPreview` |
| `createImageBitmap` in ImageViewer (SPEC-LI-3) | `createImageBitmap` in downsample.ts | **Single utility** — share via `imageUtils` |
| Dropdown skeleton (SPEC-013) | `.skeleton` class in `theme.css` | **Reuse class** — already done correctly |
| `react-window` (SPEC-029) | None needed | **Don't add** — CSS virtualization sufficient |

---

## Simplified Critical Path (What Actually Matters)

| Priority | Specs | Effort | Why |
|----------|-------|--------|-----|
| **P0-Accessibility** | 001, 002, 003, 004, 016, 018, 019 | ~6 hrs | Blocks a11y compliance; Dropdown (001) enables all others |
| **P0-Crash/OOM** | LI-1, LI-2 (merged into imageUtils), LI-3 | ~4 hrs | 100MP images crash browser; preview path fixes single mode |
| **P0-Race/State** | 021, 024 (spike first), 022, 027 | ~3 hrs | Silent data loss; stale versions; missing errors |
| **Total P0** | **7-8 specs** | **~13 hrs** | vs. 14 specs / 12 hrs in plan |

The remaining 22 specs are P1/P2 and can be deferred or deleted per YAGNI.

---

## What I Skipped / Risks

- **Did not read all 30 SPEC files** — sampled 8 representative ones (LI-1 through LI-4, 001, 013, 024, 029, 030). The patterns are consistent: over-specification, premature detail, and dependency additions.
- **Backend SSE contract unknown** — SPEC-024 assumes dual `EventSource` works; if backend serializes jobs, the whole dual-tracking approach needs redesign.
- **Tauri file protocol** — SPEC-019 / LI-2 / LI-4 assume `webkitRelativePath` works in Tauri; untested.
- **Bundle size budget** — Plan allows +20KB gzipped; `react-window` + skeletons + downsample.ts could exceed this.

---

## Verdict

**Do not execute this plan as written.** It over-engineers a UI redesign into a 30-spec waterfall. 

**Instead:**
1. **Cut Phase 2 & 4 entirely** — merge LI-1/LI-3 into Phase 1, delete LI-2 (fold into imageUtils), delete 012/013/015/029.
2. **Spike SPEC-024 backend** before any frontend work.
3. **Rewrite plan** as 3 root-problem phases (Accessibility, Crash/OOM, Race Conditions) with ~8 specs total.
4. **Move all P2 items to backlog** — revisit only if users report them.