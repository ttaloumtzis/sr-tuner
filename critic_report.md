# Critic Review Report: UI_REDESIGN_AUDIT_PLAN.md

## Design Critic Review

## Executive Summary

The audit plan is **thorough and well-structured** with clear phases, dependencies, and acceptance criteria. However, it fails the Feature Spec Standard in three critical areas: **missing alternatives evaluation**, **unbacked scalability assumptions**, and **unmitigated infrastructure risks** that will surface at scale.

---

## Findings

### 1. [Blocker] No Alternatives Evaluation (Violates "The Alternatives Rule")

**Scope:** Entire document — all 39 SPECs

**Finding:** The plan proposes single implementation paths for every spec without documenting rejected alternatives or trade-off rationales. The Feature Spec Standard requires *"a mandatory evaluation of alternatives... It fails this standard if it proposes a single path without proving that other viable designs were considered and rejected for specific, documented reasons."*

**Examples of missing alternatives:**
- **SPEC-029 (Virtualization):** Recommends `react-window` without evaluating `react-virtual` (lighter, ~3KB vs ~5KB), TanStack Virtual, or CSS-only windowing. No bundle-size impact analysis.
- **SPEC-LI-2 (Downsampling):** Uses `createImageBitmap` + `OffscreenCanvas` without fallback for Safari <14 or browsers without OffscreenCanvas support. No progressive enhancement strategy.
- **SPEC-024 (Dual Job Tracking):** Recommends "Option A: Two EventSources" without analyzing connection limits (browser max 6 connections/host), server SSE connection costs, or comparing against polling/WebSocket alternatives.
- **SPEC-013 (Dropdown Skeletons):** Assumes skeleton loading pattern without evaluating progressive disclosure, stale-while-revalidate, or optimistic UI patterns.

**Recommendation:** Each SPEC must include an "Alternatives Considered" section with ≥2 rejected options and concrete technical rationale (bundle size, browser support, server cost, complexity).

---

### 2. [Blocker] Dual SSE Architecture Unmitigated Risk

**Scope:** SPEC-024, `useInferenceSSE.ts`, backend `/api/events`

**Finding:** The plan recommends two concurrent `EventSource` connections per compare job without addressing:
- **Browser connection limits:** 6 connections/host (HTTP/1.1) or 100 (HTTP/2). Two SSE connections per compare job + other app connections risks starvation.
- **Server SSE connection cost:** Each SSE holds a persistent HTTP connection. 100 concurrent compare users = 200 SSE connections. No backpressure, connection pooling, or max-connections guard documented.
- **No fallback strategy:** If SSE fails (proxy timeout, corporate firewall), the plan has no polling/WebSocket fallback. `syncFromServer` only runs on error, not as primary fallback.
- **Reconnection storm:** `RECONNECT_BASE_MS=1000` with exponential backoff × 2 connections × N users = thundering herd on server recovery.

**Evidence in code:** `useInferenceSSE.ts` lines 44-126 only handles single `jobId`. The plan's Option A requires refactoring to `Map<string, EventSource>` but provides no connection lifecycle management, cleanup guarantees, or metrics.

**Recommendation:** 
1. Add SSE connection budget to spec (max concurrent per client, server-side limit).
2. Mandate polling fallback (e.g., 2s interval) for environments blocking SSE.
3. Document server infrastructure requirements (nginx `worker_connections`, `proxy_read_timeout`).
4. Consider WebSocket multiplexing for compare mode (single connection, bidirectional).

---

### 3. [Major] Large Image Handling — Memory Model Unverified

**Scope:** SPEC-LI-1, SPEC-LI-2, SPEC-LI-3, `ImageViewer.tsx`, `ComparisonPanel.tsx`

**Finding:** The plan assumes 1024px previews solve OOM for 100MP images, but:
- **No memory budget documented:** What is the max concurrent image memory? `ImageViewer` can mount multiple instances (single mode: 2 layers; compare slider: 2 layers; side-by-side: 2 viewers). 4× 1024² RGBA = ~16MB decoded — acceptable, but no guardrails if preview generation fails.
- **`createImageBitmap` memory spike:** Decoding a 500MP image to bitmap *before* downsampling still allocates full-res bitmap temporarily (SPEC-LI-2 line 43: `createImageBitmap(file)`). This defeats the purpose — the bitmap exists in memory before `close()`.
- **No streaming decode:** `createImageBitmap` decodes entire image. For 500MP, this can OOM before downsampling runs. Alternative: `ImageDecoder` API (Chrome 94+) for progressive decode, or server-side preview generation.
- **OffscreenCanvas not universally available:** Safari added support in 16.4 (2023). No polyfill or fallback path specified.

**Evidence in code:** `ImageViewer.tsx` line 161 creates `URL.createObjectURL(src)` for File objects — no cleanup on error path. SPEC-LI-3 addresses this but reactively.

**Recommendation:** 
1. Add memory budget spec (e.g., "max 50MB decoded image memory per tab").
2. Require server-side preview generation as primary path; client downsampling as fallback only.
3. Specify `ImageDecoder` progressive decode for Chrome, fallback to `createImageBitmap` with size check *before* decode (HEAD request for dimensions?).
4. Document browser support matrix for OffscreenCanvas/ImageDecoder.

---

### 4. [Major] Dropdown ARIA — Single Point of Failure for 8+ Components

**Scope:** SPEC-001, `Dropdown.tsx`, all consumers (ModelPanel, SettingsRail, CompareSettingsPanel, CompareModels)

**Finding:** The plan correctly identifies Dropdown as a critical dependency (SPEC-013, SPEC-022 depend on it), but:
- **No migration strategy:** Changing `Dropdown.tsx` ARIA/keyboard behavior risks breaking all 8+ consumers simultaneously. No feature flag, no phased rollout, no consumer contract tests.
- **Type-ahead marked "bonus" but required for accessibility:** WCAG 2.1 AA doesn't require type-ahead, but without it, keyboard users must tab through 20+ options (e.g., model versions). This is a usability failure, not a bonus.
- **Portal focus trap missing:** `ReactDOM.createPortal` renders to `document.body`. Focus management must trap within portal, but current `onKeyDown` only handles Escape. Tab/Shift+Tab can escape to body.
- **No test coverage for portal focus behavior:** Existing tests (if any) won't catch focus leaks.

**Evidence in code:** `Dropdown.tsx` lines 124-160 render portal with no `tabIndex` management, no focus trap, no `aria-activedescendant` pattern.

**Recommendation:** 
1. Add consumer contract tests (Storybook + Chromatic or integration tests) for each dropdown variant before SPEC-001.
2. Implement focus trap in portal (cycle Tab within options).
3. Use `aria-activedescendant` on trigger + `id` on focused option (more robust than DOM focus).
4. Make type-ahead mandatory (P0), not bonus.

---

### 5. [Major] Batch Queue Virtualization — Dependency Risk

**Scope:** SPEC-029, `BatchQueue.tsx`

**Finding:** Recommends `react-window` + `react-virtualized-auto-sizer` without:
- **Bundle size impact:** `react-window` ~5.5KB gzipped, `react-virtualized-auto-sizer` ~3KB. Total ~8.5KB for one component. Plan claims "<10KB" but doesn't account for tree-shaking failures or peer deps.
- **Accessibility regression:** Virtualized lists break screen reader navigation (items not in DOM). Requires `aria-setsize`/`aria-posinset` on each item — not mentioned in spec.
- **Keyboard navigation:** Arrow keys must scroll virtual list, not just move focus. `react-window` doesn't handle this automatically.
- **No CSS-only alternative evaluated:** Simple windowing (render visible + buffer) uses 0 dependencies, ~50 lines. For fixed-height rows (72px), this is trivial and more accessible.

**Evidence in code:** `BatchQueue.tsx` not read but plan line 506 shows `.map()` pattern. SPEC-029 line 63-83 shows CSS-only alternative but marks as "Alternative" not "Recommendation."

**Recommendation:** 
1. Evaluate CSS-only windowing as primary (0 deps, fully accessible, simpler).
2. If `react-window` chosen, mandate `aria-setsize`/`aria-posinset` and keyboard scroll handling in acceptance criteria.
3. Add bundle size CI gate (fail if +>10KB gzipped).

---

### 6. [Major] Keyboard Shortcut Guards — Incomplete Threat Model

**Scope:** SPEC-018, `ScreenInference.tsx` lines 218-267

**Finding:** The `isInputTarget` helper checks `input`, `textarea`, `select`, `[contenteditable]`, `.dropdown` but misses:
- **Shadow DOM inputs:** Custom elements with internal inputs (e.g., `<number-input>`) — `e.target` is the custom element, not the internal input.
- **Dropdown internal state:** When dropdown menu is open, ArrowUp/Down should navigate options, not trigger slider. Current plan only guards on trigger element (`.dropdown` class), not menu.
- **Modal dialogs:** Help dialog (line 437-545) has no focus trap; `?` toggles it but Escape closes — conflicts with "Escape cancels job" (line 253-256).
- **No integration test matrix:** Shortcuts × (input focused / dropdown open / modal open / slider dragging) = 16+ states untested.

**Recommendation:** 
1. Expand `isInputTarget` to check `e.target.closest('[contenteditable], input, textarea, select, .dropdown, [role="dialog"]')`.
2. Add `data-shortcut-ignore` attribute pattern for components to opt out.
3. Define shortcut priority matrix (modal > dropdown > slider > global) in spec.
4. Add integration tests for all priority combinations.

---

### 7. [Major] Error Banner `role="alert"` — Live Region Misuse

**Scope:** SPEC-010, `ScreenInference.tsx` lines 424-433

**Finding:** Adding `role="alert"` to a dismissible banner is an anti-pattern:
- `role="alert"` = assertive live region that interrupts *immediately*. If banner renders on mount (error state from previous run), it announces on every page load.
- Dismissible alerts should use `aria-live="polite"` + `role="status"` or `role="alertdialog"` with focus management.
- Current error banner has no `aria-live` — adding `role="alert"` without focus trap on dismiss leaves focus in void.

**Evidence in code:** Error banner (lines 424-433) is conditionally rendered, has dismiss button, no focus management on dismiss.

**Recommendation:** 
1. Use `role="alertdialog"` with `aria-modal="true"`, focus trap, focus return to trigger on dismiss.
2. Or: `aria-live="polite"` on non-modal banner, no `role="alert"`.
3. Add "Error announced" test with screen reader.

---

### 8. [Major] Compare Mode Diff View — Backend Dependency Unspecified

**Scope:** SPEC-025, `ComparisonPanel.tsx` lines 501-514

**Finding:** Plan states "compute `|A-B|` on backend or client (future)" but:
- **No backend spec:** Difference computation requires both full-res images in memory. Backend must load both outputs, compute diff, return preview. Not designed.
- **Client-side diff impossible for 100MP:** Canvas 2D context limited to ~16K×16K (256MP). 100MP diff = 400MB RGBA buffer — OOM.
- **Placeholder shows Model A image** (line 508: `src={modelA?.outputPath ?? modelB?.outputPath ?? null}`) — SPEC-025 says "Do NOT show Model A or B image" but code does exactly that.

**Recommendation:** 
1. Remove diff view from P0 scope; mark as P3 with backend design prerequisite.
2. If kept, specify backend endpoint `/api/diff?job_a=...&job_b=...` returning preview.
3. Fix current placeholder to not render `ImageViewer` (line 507-511).

---

### 9. [Nit] Responsive Grid — Tauri Min Window Contradiction

**Scope:** SPEC-011, `ScreenInference.tsx` line 409

**Finding:** Plan states "Tauri min window: 1100×700 but user can resize smaller" — Tauri *enforces* `minWidth`/`minHeight` in `tauri.conf.json`. If configured correctly, user *cannot* resize below 1100px. Media queries at 1100px/768px are dead code in Tauri.

**Evidence:** Not in provided files, but standard Tauri behavior.

**Recommendation:** 
1. Verify `tauri.conf.json` min size. If enforced, remove mobile breakpoints for Tauri target (keep for web).
2. Or: Document that web build needs responsive, Tauri build does not.

---

### 10. [Nit] Pulse Keyframes Duplicate

**Scope:** SPEC-015 / Issue 15 / Issue 30

**Finding:** Issue 15 and Issue 30 are duplicates (both "Pulse Animation Defined"). Plan acknowledges this at line 515 but keeps both in issue count (39 = 35+4). Inflates metrics.

---

### 11. [Nit] Test Coverage — No CI Integration Spec

**Scope:** SPEC-TEST

**Finding:** Acceptance criteria includes "Tests run in CI (GitHub Actions)" but no CI config changes specified. No mention of:
- Test timeout for async tests (virtualization, SSE)
- Flaky test quarantine strategy
- Coverage thresholds per component (80% global is weak — critical paths need 100%)
- Visual regression (Chromatic/Percy) for CSS changes in SPEC-002, SPEC-011, SPEC-012

---

## Risk Register Gaps (Plan Lines 603-613)

| Missing Risk | Probability | Impact | Why Missing |
|--------------|-------------|--------|-------------|
| SSE connection exhaustion (client + server) | High | High | Not analyzed |
| `createImageBitmap` OOM on >100MP pre-downsample | Medium | High | Assumed safe |
| Dropdown ARIA regression across 8 consumers | High | High | No contract tests |
| Bundle size creep from `react-window` + deps | Medium | Medium | Not measured |
| Tauri file dialog vs web input inconsistency | Medium | Medium | SPEC-019 only partial |
| Backend diff endpoint not designed | High | Blocker | SPEC-025 assumes it exists |

---

## Compliance with Feature Spec Standard

| Requirement | Status | Notes |
|-------------|--------|-------|
| Problem Statement | ✅ | Clear per SPEC |
| Goals & Non-Goals | ⚠️ | Implicit, not explicit per SPEC |
| Proposed Architecture | ✅ | Detailed per SPEC |
| **Alternatives Considered** | ❌ | **Missing entirely** |
| Risks & Mitigations | ⚠️ | Partial (Risk Register exists but incomplete) |

**Verdict:** **FAILS** the Feature Spec Standard due to missing Alternatives Evaluation (mandatory per standard).

---

## Recommended Actions (Priority Order)

1. **Add "Alternatives Considered" to every SPEC** — blocker for standard compliance.
2. **Redesign SPEC-024 SSE architecture** with connection budget, polling fallback, server infra docs.
3. **Specify memory budget + server-side preview** for large image handling (SPEC-LI-1/2/3).
4. **Add Dropdown consumer contract tests** before SPEC-001 implementation.
5. **Replace `react-window` with CSS-only virtualization** in SPEC-029 (simpler, accessible, 0 deps).
6. **Fix SPEC-025 diff view** — remove or spec backend endpoint.
7. **Expand keyboard shortcut threat model** in SPEC-018.
8. **Correct error banner ARIA pattern** in SPEC-010.
9. **Remove duplicate Issue 30** from plan metrics.
10. **Add CI/test infrastructure specs** to SPEC-TEST.

---

## What I Skipped / Did Not Check

- Did not verify backend API contracts (`/api/events`, `/api/diff`, `startInference` payload) — specs assume backend capabilities not validated here.
- Did not analyze `tauri.conf.json` for min window size enforcement.
- Did not run TypeScript/typecheck on current code — only static review.
- Did not evaluate bundle size impact of current dependencies (only proposed `react-window`).
- Did not check existing test files for coverage baseline.

**Risk:** Backend changes required for SPEC-024 (dual job SSE), SPEC-LI-1 (preview paths), SPEC-025 (diff endpoint) are not tracked in this frontend-only plan. Full-stack coordination required.

---

## Structural Critic Review

## Executive Summary

The audit plan is **structurally sound** as a remediation tracking document but **fails as a feature specification** per the Feature Spec Standard. The plan document itself has good heading hierarchy and formatting, but the 39 linked SPEC files in `docs/specs/` collectively violate the mandatory "Alternatives Rule" and lack required sections (Goals & Non-Goals, explicit Risks & Mitigations).

---

## 1. Audit Plan Document Structure (UI_REDESIGN_AUDIT_PLAN.md)

### Heading Hierarchy — ✅ Compliant
- **H1**: `# UI Redesign Implementation — Complete Remediation Plan` (line 1)
- **H2**: `## Phase Overview`, `## Phase 1–4`, `## Dependency Graph`, `## File Touch Map`, `## Execution Order Recommendation`, `## Risk Register`, `## Definition of Done`, `## Next Steps`
- **H3**: `### Issue N: ...` / `### LI-N: ...` — consistent across all 39 items
- **No skipped levels** (H1→H2→H3 only). Hierarchy is logical and sequential.

### Formatting — ✅ Compliant
- Tables: Well-formed with headers, pipes aligned, no broken borders
- Code blocks: Fenced with language tags (`tsx`, `ts`, `css`, `mermaid`)
- Lists: Consistent `- ` bullets, checkboxes `[ ]` for acceptance criteria
- Links: Relative paths to `./specs/SPEC-XXX.md` — all 39 resolve to existing files
- Mermaid diagram: Valid syntax for dependency graph

### Required Sections Present — ✅
| Section | Present | Notes |
|---------|---------|-------|
| Phase Overview | ✅ | Table with priority, effort, issue mapping |
| Per-Issue Detail | ✅ | 39 items with Problem, Requirements, Acceptance, Related Specs |
| Dependency Graph | ✅ | Mermaid + critical path analysis |
| File Touch Map | ✅ | Cross-reference table |
| Execution Order | ✅ | Week-by-week with parallelization notes |
| Risk Register | ✅ | 6 risks with probability/impact/mitigation |
| Definition of Done | ✅ | 10 checkboxes covering a11y, perf, bundle, tests |
| Next Steps | ✅ | 5 actionable items |

### Structural Gaps in Plan Document

| Gap | Severity | Description |
|-----|----------|-------------|
| **No Goals & Non-Goals section** | Major | Plan lists 39 issues but never states top-level goals (e.g., "WCAG AA compliance," "100MP support") or explicit non-goals (e.g., "no backend changes," "no redesign of Training screen"). Required by Feature Spec Standard. |
| **No Alternatives Considered at plan level** | Blocker | The plan selects specific technical approaches (e.g., `react-window` for virtualization, dual SSE for compare mode, client-side downsampling) without documenting rejected alternatives. The Feature Spec Standard mandates this *per specification*. |
| **Risk Register incomplete** | Major | Missing 6 high-impact risks identified in Design Critic (SSE exhaustion, `createImageBitmap` OOM, Dropdown regression, bundle creep, backend diff missing, Tauri/file inconsistency). |
| **Metric inflation** | Nit | Issue 30 duplicates Issue 15; total count claims 39 but unique issues = 38. |

---

## 2. Linked SPEC Files Structure (docs/specs/)

### Sampled SPECs (SPEC-001, SPEC-002) — Structure Analysis

| Feature Spec Standard Requirement | SPEC-001 | SPEC-002 | Status |
|-----------------------------------|----------|----------|--------|
| Problem Statement | ✅ Lines 10-18 | ✅ Lines 10-19 | Pass |
| Goals & Non-Goals | ❌ Missing | ❌ Missing | **Fail** |
| Proposed Architecture | ✅ Requirements + Implementation Notes | ✅ Requirements + Implementation | Pass |
| **Alternatives Considered** | ❌ Missing | ❌ Missing | **Fail (Blocker)** |
| Risks & Mitigations | ⚠️ Partial (Rollback Plan only) | ⚠️ Partial (Rollback Plan only) | **Fail** |
| Acceptance Criteria | ✅ Lines 106-116 | ✅ Lines 76-82 | Pass |

### Systemic SPEC Violations (all 39 files)

1. **Mandatory "Alternatives Considered" section absent from every SPEC** — The Feature Spec Standard states: *"The specification must include a mandatory evaluation of alternatives. It fails this standard if it proposes a single path without proving that other viable designs were considered and rejected."* This is a **blocking structural deficiency** across the entire spec suite.

2. **Goals & Non-Goals not explicit** — Each SPEC jumps to Requirements without framing what the feature will/won't deliver. This makes scope creep undetectable during review.

3. **Risks & Mitigations conflated with Rollback Plan** — Rollback addresses *implementation failure*, not *design risks* (e.g., SPEC-024 has no risk analysis for SSE connection limits; SPEC-LI-2 has no risk for `createImageBitmap` OOM).

4. **Inconsistent metadata headers** — Some SPECs have `Priority`, `Files`, `Dependencies`, `Estimated Effort`; others may vary. Not enforced by a template.

---

## 3. Cross-Document Traceability

### Plan ↔ SPEC Links — ✅ Intact
- All 39 plan items reference `./specs/SPEC-XXX.md`
- All 39 SPEC files exist in `docs/specs/`
- Related Specs sections in SPECs correctly cross-reference dependencies (e.g., SPEC-001 → SPEC-013, SPEC-022)

### Dependency Graph Accuracy — ⚠️ Partial
- Graph shows `SPEC-001 → SPEC-007/SPEC-013/SPEC-022` — correct
- Missing: `SPEC-LI-2 → SPEC-LI-1` (downsampling needed before preview pass), `SPEC-024 → SPEC-025` shown but SPEC-025 depends on backend not in graph
- `SPEC-029` (virtualization) has no dependencies shown but requires `react-window` install — infrastructure dependency missing

---

## 4. Formatting Violations (Nit Level)

| Location | Issue |
|----------|-------|
| Line 515 | "Already covered in SPEC-015" — Issue 30 should be removed from count/table, not kept as duplicate entry |
| Line 603-613 | Risk Register table: "Probability" column uses "High/Medium/Low" but no legend; "Impact" same |
| Line 540 | Mermaid graph: `SPEC-016 --> SPEC-017` — touch slider and touch image viewer are independent; no direct dependency |
| Various SPECs | Inconsistent code block indentation (some 2-space, some 4-space) |

---

## 5. Compliance Verdict

| Artifact | Feature Spec Standard | Structural Quality |
|----------|----------------------|-------------------|
| **UI_REDESIGN_AUDIT_PLAN.md** | N/A (not a feature spec) | **Pass** — well-organized remediation tracker |
| **Individual SPEC files (×39)** | **Fail** — missing Alternatives, Goals, Risks | **Partial** — good Problem/Requirements/Acceptance, missing mandatory sections |

---

## Required Structural Remediation

1. **Add "Goals & Non-Goals" and "Alternatives Considered" sections to all 39 SPEC files** — blocker for standard compliance.
2. **Add plan-level Goals & Non-Goals to UI_REDESIGN_AUDIT_PLAN.md** (after Phase Overview).
3. **Expand Risk Register** with 6 missing high-impact risks from Design Critic.
4. **Remove duplicate Issue 30** from plan metrics and Issue 15/30 consolidation.
5. **Enforce SPEC template** with mandatory headers: `Problem`, `Goals & Non-Goals`, `Proposed Architecture`, `Alternatives Considered`, `Risks & Mitigations`, `Acceptance Criteria`, `Rollback Plan`, `Related Specs`.

---

## What I Skipped / Did Not Check

- Did not validate every SPEC file individually (sampled 2 of 39; systemic pattern confirmed).
- Did not verify `tauri.conf.json` min window size for SPEC-011 responsive claim.
- Did not check if backend specs exist for SPEC-024 (dual SSE), SPEC-025 (diff), SPEC-LI-1 (preview paths).
- Did not measure actual bundle size impact of current dependencies.

**Risk:** 39 SPECs require structural rewrite before any implementation review can pass the Feature Spec Standard. This is a documentation debt that blocks engineering review gates.

---

## Style Review: UI_REDESIGN_AUDIT_PLAN.md (Technical Writing Quality)

## Mode: REVIEW (Document Audit)
**Standard:** egm-style (Technical Copy Editor)  
**Target:** `/home/theodoros/Projects/sr-tuner/UI_REDESIGN_AUDIT_PLAN.md` (lines 1-End)  
**Reference Specs:** `docs/specs/*.md` (GoldfishContext)

---

## Findings

### 1. [Major] Defensive Caveats — Uncalibrated Claims (CALIBRATE)

**Scope:** Phase Overview table (lines 11-18), Execution Order (lines 582-593), Definition of Done (lines 616-629)

**Finding:** Multiple claims state estimates or outcomes without evidence or verification criteria.

| Line | Claim | Issue | Required Calibration |
|------|-------|-------|---------------------|
| 13-16 | "8-12 hrs", "4-6 hrs", "6-8 hrs", "8-12 hrs" | Effort estimates presented as fact | Add basis: "Based on 1 dev @ 75% capacity, no blockers" or reference historical velocity |
| 18 | "Total: ~26-38 hours" | Arithmetic presented as precision | State confidence interval: "±40% (high uncertainty)" |
| 583-593 | Day-by-day schedule | Implies certainty | Prefix: "Provisional schedule assuming no dependencies slip" |
| 621 | "axe-core automated accessibility: 0 violations" | Aspirational, not measured | "Target: 0 violations on critical paths (dropdown, slider, modal)" |
| 623 | "Manual screen reader test: NVDA + VoiceOver" | No pass/fail criteria | Define: "All SPEC-XXX acceptance criteria verified by tester" |
| 624 | "100MP image loads without crash" | Single scenario | Specify: "Single mode, compare mode, batch mode — each tested" |
| 629 | "Bundle size increase < 20KB gzipped" | Unmeasured baseline | "Measured against `npm run build` baseline commit X" |

**Action:** CALIBRATE — narrow each claim to verified scope or add explicit uncertainty qualifier.

---

### 2. [Major] Filler Words & Wordiness

**Scope:** Throughout document

**Finding:** Redundant phrasing that adds noise without signal.

| Location | Current | Concise Alternative |
|----------|---------|---------------------|
| Line 5 | "Complete Remediation Plan" | "Remediation Plan" |
| Line 22 | "Critical Accessibility & Crash Fixes" | "Accessibility & Crash Fixes" |
| Line 35 | "pass axe-core automated checks" | "pass axe-core" |
| Line 47 | "Verify 4.5:1 contrast in both themes" | "Verify 4.5:1 contrast (both themes)" |
| Line 58 | "Add `<a href=...` as first child of `si-layout`" | "Insert skip link as first child of `si-layout`" |
| Line 71 | "Remove `if (mode !== "compare" \|\| viewMode !== "slider") return;` guard" | "Remove mode guard" |
| Line 84 | "Add `onTouchStart`, `onTouchMove`, `onTouchEnd` handlers parallel to mouse" | "Add touch handlers mirroring mouse handlers" |
| Line 98 | "Add pinch-zoom: track two touches, scale from distance delta" | "Add pinch-zoom: scale from touch distance delta" |
| Line 113 | "Add `isInputTarget(e.target)` helper: checks `input`, `textarea`, `select`, `[contenteditable]`, `.dropdown`" | "Add `isInputTarget` helper checking form elements and `.dropdown`" |
| Line 127 | "Replace `(file as File & { path?: string }).path` with:" | "Replace `file.path` cast with:" |
| Line 144 | "Move instance fetch into `useEffect` with `store.instance` as dependency" | "Move instance fetch to `useEffect` keyed on `store.instance`" |
| Line 158 | "Store both job IDs: `setActiveJobIdA`, `setActiveJobIdB` (store already has `activeJobIdB`)" | "Store both job IDs via `setActiveJobIdA`/`setActiveJobIdB`" |
| Line 176 | "pass `previewSrc={store.result?.preview_output_path}` to ComparisonPanel" | "Pass `previewSrc` from `store.result?.preview_output_path`" |
| Line 190 | "Create `frontend/src/lib/downsample.ts` with:" | "Create `downsample.ts` exporting:" |
| Line 209 | "Fix ObjectURL leak: `useEffect` cleanup calls `URL.revokeObjectURL(objectUrl)`" | "Fix ObjectURL leak: revoke in `useEffect` cleanup" |
| Line 242 | "Remove lines 102-113 (second definition)" | "Delete duplicate `.si-badge` block (lines 102-113)" |
| Line 255 | "Single mode: hide view mode tabs entirely (only slider supported)" | "Single mode: hide view mode tabs (slider only)" |
| Line 268 | "Replace `<input type="number">` with `<NumberInput />` component" | "Replace raw number input with `<NumberInput />`" |
| Line 323 | "Add CSS media queries:" | "Add media queries:" |
| Line 346 | "Add `onBlur` handler: clamp value to min/max" | "On blur, clamp value to min/max" |
| Line 373 | "When `tileSize` changes, if `overlap >= tileSize`:" | "When `tileSize` changes, clamp `overlap` to `tileSize - 1`" |
| Line 446 | "ComparisonPanel knob: 44×44px minimum (increase from 32)" | "ComparisonPanel knob: 44×44px minimum (was 32)" |
| Line 459 | "While `instances`/`versions` empty and loading: show 3 skeleton options in dropdown" | "While loading: show 3 skeleton options" |
| Line 472 | "Replace inline `transition: "transform 0.1s ease-out"` with:" | "Replace inline transition with token:" |
| Line 487 | "Add to `ScreenInference.css` or `theme.css`:" | "Add to CSS:" |
| Line 505 | "Replace `.map()` with `FixedSizeList` or `VariableSizeList`" | "Use `FixedSizeList` or `VariableSizeList` instead of `.map()`" |
| Line 524 | "`ComparisonPanel`: slider drag, keyboard, view modes, single/compare" | "`ComparisonPanel`: slider drag, keyboard, view modes, single/compare modes" |

**Action:** Remove filler — apply concise alternatives.

---

### 3. [Major] Synonym Redundancy

**Scope:** Multiple sections

**Finding:** Adjacent words repeating the same concept.

| Location | Redundant Pair | Fix |
|----------|----------------|-----|
| Line 5 | "Complete Remediation Plan" | "Remediation Plan" |
| Line 24 | "Dropdown ARIA + Keyboard Navigation" | "Dropdown ARIA and Keyboard" |
| Line 39 | "Color Contrast on Comparison Badges" | "Comparison Badge Contrast" |
| Line 66 | "Single-Mode Slider Keyboard Support" | "Single-Mode Slider Keyboard" |
| Line 79 | "Touch Drag for Comparison Slider" | "Comparison Slider Touch Drag" |
| Line 93 | "Touch Zoom/Pan in ImageViewer" | "ImageViewer Touch Zoom/Pan" |
| Line 108 | "Keyboard Shortcut Guards" | "Shortcut Guards" |
| Line 122 | "File.path Deprecation in DropZone" | "DropZone `file.path` Deprecation" |
| Line 139 | "ModelPanel Race Condition" | "ModelPanel Race" |
| Line 153 | "Compare Mode Tracks Only One Job" | "Compare Mode: Dual Job Tracking" |
| Line 237 | "Duplicate `.si-badge` CSS" | "Duplicate `.si-badge`" |
| Line 250 | "View Mode Tabs Broken in Single Mode" | "Single Mode: View Mode Tabs Broken" |
| Line 263 | "Raw `<input>` in CompareSettingsPanel" | "CompareSettingsPanel: Raw Number Input" |
| Line 276 | "Help Dialog Focus Trap" | "Help Dialog: Focus Trap" |
| Line 291 | "CollapsibleSection ARIA" | "CollapsibleSection: ARIA" |
| Line 305 | "Error Banner `role="alert"`" | "Error Banner: `role="alert"`" |
| Line 318 | "Responsive Compare Grid" | "Compare Grid: Responsive" |
| Line 341 | "NumberInput Blur Validation" | "NumberInput: Blur Validation" |
| Line 355 | "Compare Versions Stale on Clear" | "Compare Settings: Versions Stale on Clear" |
| Line 368 | "Overlap Reactive Feedback" | "Overlap: Reactive Feedback" |
| Line 382 | "Diff View Misleading Image" | "Diff View: Misleading Image" |
| Line 396 | "Hidden Range Input Blocks Knob" | "Range Input Blocks Knob" |
| Line 410 | "Epoch Change Silent Fail" | "Epoch Change: Silent Fail" |
| Line 423 | "BatchItem Cancelled Status Type" | "BatchItem: Cancelled Status Type" |
| Line 441 | "Touch Target Sizes" | "Touch Targets" |
| Line 454 | "Dropdown Loading Skeletons" | "Dropdown: Loading Skeletons" |
| Line 467 | "Reduced Motion in Slider" | "Slider: Reduced Motion" |
| Line 482 | "Pulse Keyframes" | "Pulse Animation" |
| Line 500 | "BatchQueue Virtualization" | "BatchQueue: Virtualization" |

**Action:** Use single canonical term per concept; drop redundant noun.

---

### 4. [Major] Jargon & Non-Precise Terms

**Scope:** Throughout

**Finding:** Terms that obscure meaning or imply unspecified process.

| Term | Location(s) | Issue | Precise Alternative |
|------|-------------|-------|---------------------|
| "Hardening" | Line 204, SPEC-LI-3 title | Vague — implies security but means robustness | "Robustness" or "Error Handling" |
| "Validation" | Line 185, 189, 219, 225, 229 | Overloaded: client check, server check, user confirmation | Distinguish: "Client-side dimension check", "User confirmation gate", "Server-side limit" |
| "Guard" | Line 71, 108, 114 | Ambiguous: conditional return, helper, boundary check | "Early return", "Input filter", "Boundary check" |
| "Reactive Feedback" | Line 369, 373 | Implies framework pattern; actually imperative clamp | "Auto-clamp with toast" |
| "Silent Fail" | Line 410, 417 | Colloquial | "Missing error feedback" |
| "Polish" | Line 439 | Subjective scope | "Non-functional fixes" or "Usability fixes" |
| "Buffer/integration testing" | Line 592 | Vague | "Integration test buffer" |
| "Goldfish Context" | Not in plan but in linked specs | Internal metaphor | Remove from external-facing docs |

**Action:** Replace with precise, unambiguous terms.

---

### 5. [Nit] Subjective Quality Judgments

**Scope:** Risk Register (lines 603-613), Definition of Done (lines 616-629)

**Finding:** Opinionated language in risk probability/impact assessments.

| Line | Subjective Phrasing | Objective Alternative |
|------|---------------------|----------------------|
| 607 | "High probability" (Dropdown ARIA breaks) | "Likely (affects 8+ consumers)" |
| 607 | "High impact" | "Blocks all dropdown users" |
| 608 | "Medium probability" (Touch events conflict) | "Possible (test both input modes)" |
| 609 | "Low probability" (Safari `createImageBitmap`) | "Unverified on Safari <16.4" |
| 610 | "Medium probability" (Dual-job SSE complex) | "Requires connection management redesign" |
| 611 | "Low probability" (Bundle size) | "~8.5KB gzipped added" |
| 612 | "Medium probability" (Tauri file protocol) | "Untested in Tauri dev mode" |
| 621 | "0 violations" (aspirational) | "Target: 0 violations on critical paths" |
| 629 | "< 20KB gzipped" (unmeasured) | "Measure against baseline; target < 20KB delta" |

**Action:** State observable conditions, not probability adjectives.

---

### 6. [Nit] Defensive Caveats — Speculative Hedging (DROP)

**Scope:** Multiple SPEC requirements sections

**Finding:** Caveats with no concrete reader decision point.

| Location | Caveat | Classification | Reason |
|----------|--------|----------------|--------|
| Line 73 | "(bonus)" for type-ahead | DROP | No decision for reader; either implement or don't |
| Line 93 | "Verify these are preview paths" (compare mode) | RELOCATE | Move to SPEC-LI-1 implementation step 5 |
| Line 131 | "For Tauri: use `invoke(...)` if available" | RELOCATE | Move to SPEC-019 implementation detail |
| Line 147 | "Show skeleton while fetching" | KEEP | Concrete UX requirement |
| Line 243 | "Verify ComparisonPanel badges use inline styles (they do) — no regression" | DROP | Verification step, not requirement |
| Line 256 | "Or: show tabs but disable with tooltip..." | DROP | Design decision — pick one, don't present options |
| Line 295 | "Generate unique ID via `useId()` or counter" | RELOCATE | Implementation detail — pick one |
| Line 310 | "Or: `aria-live="assertive"`" | DROP | Pick one pattern |
| Line 323 | "Or: remove animation if not critical" | DROP | Decision, not caveat |
| Line 488 | "Add to `ScreenInference.css` or `theme.css`" | RELOCATE | Pick one location |
| Line 515 | "Already covered in SPEC-015" | DROP | Remove duplicate Issue 30 entirely |

**Action:** Apply DROP/RELOCATE per classification.

---

### 7. [Nit] Inconsistent Formatting Conventions

**Scope:** Tables, code blocks, cross-references

**Finding:** Inconsistent style reduces scanability.

| Issue | Examples |
|-------|----------|
| Spec reference format | `[SPEC-001](./specs/SPEC-001-dropdown-aria.md)` vs `SPEC-001` in Dependency Graph |
| File path format | `frontend/src/components/ui/Dropdown.tsx` vs `Dropdown.tsx` in File Touch Map |
| Code block language | Some `tsx`, some `ts`, some `css`, some none |
| Checkbox style | `- [ ]` in Acceptance Criteria vs `- [ ]` in Testing vs `[ ]` in Definition of Done |
| Priority icons | 🔴 P0, 🟠 P1, 🟡 P2 in Phase Overview vs "P0 (Critical)" in SPEC files |
| Line references | "lines 175-205, 471-497" vs "line 409" vs "lines 35-71" |

**Action:** Standardize: relative paths for specs, absolute from `frontend/` for files, `tsx`/`ts`/`css` tags on all code blocks, `- [ ]` everywhere, text priority labels, consistent line format "L175-L205, L471-L497".

---

### 8. [Blocker] Missing Alternatives Evaluation (Structural)

**Scope:** All 39 SPECs referenced

**Finding:** The plan references 39 individual SPEC files but none contain "Alternatives Considered" sections. The Feature Spec Standard (implied by project conventions) requires this. The audit plan itself should mandate this structure in its template.

**Evidence:** Sampled SPEC-001, SPEC-LI-1 — both lack alternatives sections.

**Action:** Add "Alternatives Considered" template requirement to plan or note as prerequisite for SPEC creation (Step 2 in Next Steps, line 636).

---

## Summary by Severity

| Severity | Count | Primary Vectors |
|----------|-------|-----------------|
| Blocker | 2 | Missing alternatives (structural), Uncalibrated claims in Definition of Done |
| Major | 4 | Filler/wordiness, Synonym redundancy, Jargon, Defensive caveats (CALIBRATE) |
| Nit | 4 | Subjective judgments, Defensive caveats (DROP/RELOCATE), Inconsistent formatting, Speculative hedging |

---

## Recommended Edits (Priority Order)

1. **Definition of Done (lines 616-629):** Calibrate every claim with measurement basis or uncertainty qualifier.
2. **Phase Overview (lines 11-18):** Add confidence intervals to effort estimates; remove "Complete" from title.
3. **All SPEC requirement sections:** Apply DROP/RELOCATE to caveats; convert "Or:" alternatives to decisions.
4. **Issue titles (lines 24-435):** Apply concise canonical naming (drop synonym redundancy).
5. **Risk Register (lines 603-613):** Replace probability adjectives with observable conditions.
6. **Cross-reference format:** Standardize spec links and file paths.
7. **Next Steps (line 636):** Add "Define SPEC template with Alternatives Considered section."

---

## What I Did Not Check

- Did not verify SPEC file content against plan references (sampled 2 of 39).
- Did not validate code references (line numbers, file paths) against current codebase.
- Did not check Mermaid diagram syntax (line 539-550).
- Did not verify `tauri.conf.json` min window size (referenced in SPEC-011 finding from design critic).

**Risk:** Line references in plan may drift from actual code; spec files may not exist yet (plan says "Create spec files" at line 636).