# UI Redesign Implementation — Complete Remediation Plan

**Generated:** 2026-12-09  
**Scope:** All issues from UI audit + large image handling + accessibility gaps  
**Total Issues:** 35 (audit) + 4 (large image) = 39 items (37 remediation tasks + 2 verification checkpoints)

---

## Phase Overview

| Phase | Focus | Issues | Est. Effort | Priority |
|-------|-------|--------|-------------|----------|
| **1** | Critical Accessibility & Crash Fixes | 1, 2, 3, 4, 16, 17, 18, 19, 21 | 8-12 hrs | 🔴 P0 |
| **2** | Large Image Handling + Compare Job Tracking | 24, LI-1, LI-2, LI-3, LI-4 | 6-8 hrs | 🔴 P0 |
| **3** | Core Visual/Functional Bugs | 5, 6, 7, 8, 9, 10, 11, 20, 22, 23, 25, 26, 27, 28 | 6-8 hrs | 🟠 P1 |
| **4** | Polish & Testing | 12, 13, 14, 15, 29, 30, 31, 32, 33, 34, 35 + Tests | 8-12 hrs | 🟡 P2 |

**Total: ~26-38 hours**

---

## Goals & Non-Goals

**Goals:**
- WCAG 2.1 AA accessibility compliance for all inference screen components
- Support 100MP+ images without browser OOM (single, batch, compare modes)
- Zero race conditions / stale state in model selection and job tracking
- Compare mode tracks both jobs with progress, errors, and completion

**Non-Goals:**
- Backend API changes (SSE protocol, workers.py modifications)
- Training screen redesign (Phase 3 already complete)
- Mobile-first responsive redesign (Tauri enforces min 1100×700)
- New animation system (existing spinner/transition patterns sufficient)

---

## Phase 1: Critical Accessibility & Crash Fixes (P0)

### Issue 1: Dropdown ARIA + Keyboard Navigation
**File:** `frontend/src/components/ui/Dropdown.tsx`  
**Spec:** [SPEC-001](./specs/SPEC-001-dropdown-aria.md)

**Requirements:**
- Add `role="combobox"`, `aria-expanded`, `aria-haspopup="listbox"` to trigger
- Add `role="listbox"` to menu, `role="option"` + `aria-selected` to items
- Implement keyboard: ArrowUp/Down (navigate), Home/End (first/last), Enter/Space (select), Escape (close), Tab (close + move focus)
- Maintain global single-open registry (already exists)
- Test with screen reader (NVDA/VoiceOver)

**Acceptance:** All dropdowns in app (ModelPanel, SettingsRail, CompareSettingsPanel, CompareModels) pass axe-core automated checks.

---

### Issue 2: Color Contrast on Comparison Badges
**File:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 175-205, 471-497)  
**Spec:** [SPEC-002](./specs/SPEC-002-badge-contrast.md)

**Requirements:**
- Replace `rgba(245,166,35,0.85)` (LR) → `var(--amber)` with `color: var(--bg0)`
- Replace `rgba(34,197,94,0.85)` (SR) → `var(--green)` with `color: var(--bg0)`
- Replace `rgba(168,85,247,0.85)` (Model B) → `var(--purple)` with `color: var(--bg0)`
- Verify 4.5:1 contrast in both themes

**Acceptance:** All badges meet WCAG AA contrast.

---

### Issue 3: Skip Link Missing
**File:** `frontend/src/screens/inference/ScreenInference.tsx`  
**Spec:** [SPEC-003](./specs/SPEC-003-skip-link.md)

**Requirements:**
- Add `<a href="#main-content" className="skip-link">Skip to main content</a>` as first child of `si-layout`
- Add `id="main-content"` to stage container
- Style per `tokens.css` skip-link rules (already defined)

**Acceptance:** Tab from address bar lands on skip link → Enter jumps to stage.

---

### Issue 4: Single-Mode Slider Keyboard Support
**File:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 66-86)  
**Spec:** [SPEC-004](./specs/SPEC-004-slider-keyboard.md)

**Requirements:**
- Remove `if (mode !== "compare" || viewMode !== "slider") return;` guard
- Apply ArrowLeft/Right (1%), Shift+Arrow (10%), Escape (50%) to **both** single and compare slider modes
- Ensure hidden `<input type="range">` syncs in both modes

**Acceptance:** Keyboard slider works identically in Single and Compare modes.

---

### Issue 16: Touch Drag for Comparison Slider
**File:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 60-64)  
**Spec:** [SPEC-016](./specs/SPEC-016-touch-slider.md)

**Requirements:**
- Add `onTouchStart`, `onTouchMove`, `onTouchEnd` handlers parallel to mouse
- Calculate position from `e.touches[0].clientX`
- Prevent scroll during drag (`touch-action: none` on container)
- Test on iOS Safari + Android Chrome

**Acceptance:** Slider draggable on touch devices in both modes.

---

### Issue 17: Touch Zoom/Pan in ImageViewer
**File:** `frontend/src/components/ui/ImageViewer.tsx` (lines 56-76)  
**Spec:** [SPEC-017](./specs/SPEC-017-touch-imageviewer.md)

**Requirements:**
- Add pinch-zoom: track two touches, scale from distance delta
- Add two-finger pan: translate from centroid delta
- Single-finger pan when zoomed >1x (existing mouse drag logic)
- Respect `prefers-reduced-motion` for animations
- Clamp scale 0.1x–10x

**Acceptance:** Pinch-zoom and pan work on touch; no conflicts with slider.

---

### Issue 18: Keyboard Shortcut Guards
**File:** `frontend/src/screens/inference/ScreenInference.tsx` (lines 218-267)  
**Spec:** [SPEC-018](./specs/SPEC-018-keyboard-guards.md)

**Requirements:**
- Add `isInputTarget(e.target)` helper: checks `input`, `textarea`, `select`, `[contenteditable]`, `.dropdown`
- Wrap all shortcut handlers: `if (isInputTarget(e.target)) return;`
- Exception: Escape always closes modals/dropdowns
- Exception: `?` shows help even in inputs (but prevent default)

**Acceptance:** Can type `?`, `o`, `Enter` in text fields without triggering shortcuts.

---

### Issue 19: File.path Deprecation in DropZone
**File:** `frontend/src/components/ui/DropZone.tsx` (lines 83, 108)  
**Spec:** [SPEC-019](./specs/SPEC-019-file-path.md)

**Requirements:**
- Replace `(file as File & { path?: string }).path` with:
  ```ts
  const filePath = 'webkitRelativePath' in file ? file.webkitRelativePath : file.name;
  ```
- For Tauri: use `invoke("read_file_path", { file })` if available
- Fallback to `file.name` for web
- Add test for Firefox/Safari compatibility

**Acceptance:** File selection works in Firefox, Safari, Chrome, Tauri.

---

### Issue 21: ModelPanel Race Condition
**File:** `frontend/src/screens/inference/ModelPanel.tsx` (lines 35-71)  
**Spec:** [SPEC-021](./specs/SPEC-021-modelpanel-race.md)

**Requirements:**
- Move instance fetch into `useEffect` with `store.instance` as dependency
- Or: fetch instances first, then apply stored instance in same effect
- Clear versions when instance changes to null
- Show skeleton while fetching

**Acceptance:** No stale/empty version dropdown after instance selection.

---

## Phase 2: Large Image Handling + Compare Job Tracking (P0)

### Issue 24: Compare Mode Tracks Only One Job
**File:** `frontend/src/screens/inference/ScreenInference.tsx` (lines 145-148)  
**Spec:** [SPEC-024](./specs/SPEC-024-dual-job-tracking.md)

**Requirements:**
- Store both job IDs: `setActiveJobIdA`, `setActiveJobIdB` (store already has `activeJobIdB`)
- Connect two SSE listeners or multiplex single listener with job filter
- Update status when **both** complete; error if either fails
- Show combined progress in UI

**Acceptance:** Both Model A and B progress/errors visible; done only when both complete.

---

### LI-1: Single Mode Uses Previews
**Files:** `ScreenInference.tsx`, `ComparisonPanel.tsx`, `ImageViewer.tsx`  
**Spec:** [SPEC-LI-1](./specs/SPEC-LI-1-previews.md)

**Requirements:**
- `ScreenInference`: pass `previewSrc={store.result?.preview_output_path}` to ComparisonPanel
- `ComparisonPanel` single mode: use `previewSrc` for slider display, `resultSrc` for download/fullscreen
- `ImageViewer`: add `displaySrc` prop (for preview), keep `src` for download/zoom
- Toolbar "Open fullscreen" uses `src` (full-res), slider uses `displaySrc`

**Acceptance:** 100MP output displays via 1024px preview; no browser OOM.

---

### LI-2: Client-Side 100MP Validation
**Files:** `DropZone.tsx`, new `downsample.ts`  
**Spec:** [SPEC-LI-2](./specs/SPEC-LI-2-validation.md)

**Requirements:**
- Create `frontend/src/lib/downsample.ts` with:
  - `getImageDimensions(file)` → `{width, height}` via `createImageBitmap`
  - `downsampleImage(file, maxDim)` → `{blob, width, height}` via OffscreenCanvas
  - `exceedsMaxMP(width, height)` → boolean (100MP limit)
- In `DropZone.handleDrop` / `handleBrowse`:
  - Check dimensions before `onSelect`
  - If >100MP: show inline alert "Image exceeds 100 MP (X MP). Continue anyway?"
  - User must confirm to proceed
- Generate preview blob immediately for instant UI feedback

**Acceptance:** >100MP files blocked with confirmation; preview shows instantly.

---

### LI-3: ImageViewer Hardening
**File:** `ImageViewer.tsx`  
**Spec:** [SPEC-LI-3](./specs/SPEC-LI-3-imageviewer-hardening.md)

**Requirements:**
- Fix ObjectURL leak: `useEffect` cleanup calls `URL.revokeObjectURL(objectUrl)`
- Add `loading="lazy"` to `<img>`
- Catch `OutOfMemoryError` in `onError`, show "Image too large to display" with "Download full-res" button
- Use `createImageBitmap()` for async decode (off main thread)
- Add `imageBitmap` ref, close on unmount

**Acceptance:** No memory leaks; OOM handled gracefully; decode non-blocking.

---

### LI-4: Batch/Compare Validation
**Files:** `SettingsRail.tsx`, `CompareSettingsPanel.tsx`  
**Spec:** [SPEC-LI-4](./specs/SPEC-LI-4-batch-compare.md)

**Requirements:**
- `SettingsRail.addBatchItems`: validate each file via `getImageDimensions` before adding
- `CompareSettingsPanel`: validate Model A/B input on change
- Show warning badge on invalid items
- Disable Run if any item >100MP unconfirmed

**Acceptance:** Batch/Compare modes same protection as Single.

---

---

## Phase 3: Core Visual/Functional Bugs (P1)

### Issue 5: Duplicate `.si-badge` CSS
**File:** `frontend/src/screens/inference/ScreenInference.css`  
**Spec:** [SPEC-005](./specs/SPEC-005-duplicate-badge.md)

**Requirements:**
- Remove lines 102-113 (second definition)
- Keep lines 48-56 (ModelPanel badges)
- Verify ComparisonPanel badges use inline styles (they do) — no regression

**Acceptance:** ModelPanel badges render correctly; no duplicate class warning.

---

### Issue 6: View Mode Tabs Broken in Single Mode
**File:** `ComparisonPanel.tsx` (lines 115-135)  
**Spec:** [SPEC-006](./specs/SPEC-006-viewmode-tabs.md)

**Requirements:**
- Single mode: hide view mode tabs entirely (only slider supported)
- Or: show tabs but disable with tooltip "Single mode: slider only"
- Compare mode: keep working tabs

**Acceptance:** No disabled non-functional tabs in Single mode.

---

### Issue 7: Raw `<input>` in CompareSettingsPanel
**File:** `CompareSettingsPanel.tsx` (lines 180-197)  
**Spec:** [SPEC-007](./specs/SPEC-007-numberinput.md)

**Requirements:**
- Replace `<input type="number">` with `<NumberInput />` component
- Pass `min`, `max`, `step`, `title`, `compact`
- Remove inline styles — use component defaults

**Acceptance:** Consistent styling, validation, theme integration.

---

### Issue 8: Help Dialog Focus Trap
**File:** `ScreenInference.tsx` (lines 437-451)  
**Spec:** [SPEC-008](./specs/SPEC-008-focus-trap.md)

**Requirements:**
- Add `useEffect` on mount: focus Close button
- Trap Tab/Shift+Tab within modal (focus first/last focusable)
- Escape closes dialog (already via `?` toggle)
- Click overlay closes (already)
- Restore focus to trigger on close

**Acceptance:** Keyboard-only navigation works; no focus escape.

---

### Issue 9: CollapsibleSection ARIA
**File:** `CollapsibleSection.tsx`  
**Spec:** [SPEC-009](./specs/SPEC-009-collapsible-aria.md)

**Requirements:**
- Add `aria-expanded={open}` to header button
- Add `aria-controls="collapsible-body-{id}"` to header
- Add `id="collapsible-body-{id}"` to body div
- Generate unique ID via `useId()` or counter

**Acceptance:** Screen reader announces expanded/collapsed state.

---

### Issue 10: Error Banner `role="alert"`
**File:** `ScreenInference.tsx` (lines 424-433)  
**Spec:** [SPEC-010](./specs/SPEC-010-error-alert.md)

**Requirements:**
- Add `role="alert"` to error banner container
- Or: `aria-live="assertive"` for immediate announcement
- Keep dismiss button functional

**Acceptance:** Screen reader announces error immediately on appearance.

---

### Issue 11: Responsive Compare Grid
**Files:** `ScreenInference.tsx` (line 409), `ScreenInference.css`  
**Spec:** [SPEC-011](./specs/SPEC-011-responsive-grid.md)

**Requirements:**
- Add CSS media queries:
  ```css
  @media (max-width: 1100px) {
    .si-grid { grid-template-columns: 1fr; }
    .si-settings { order: 2; }
    .si-stage { order: 1; }
  }
  @media (max-width: 768px) {
    .si-mode-selector { flex-wrap: wrap; }
  }
  ```
- Compare mode: stack panels vertically on narrow screens
- Settings rail: full-width below stage on mobile

**Acceptance:** No horizontal scroll at 768px; usable at 375px.

---

### Issue 20: NumberInput Blur Validation
**File:** `NumberInput.tsx`  
**Spec:** [SPEC-020](./specs/SPEC-020-numberinput-blur.md)

**Requirements:**
- Add `onBlur` handler: clamp value to min/max
- If empty/NaN → set to min (or 0)
- Call `onChange` with clamped value
- Show brief inline error if was out of range

**Acceptance:** Typing "9999" then blur clamps to max.

---

### Issue 22: Compare Versions Stale on Clear
**File:** `CompareSettingsPanel.tsx` (lines 102-116)  
**Spec:** [SPEC-022](./specs/SPEC-022-versions-clear.md)

**Requirements:**
- In `useEffect` for `modelA.instance`/`modelB.instance`:
  - If `instance` is null/undefined → `setVersionsA([])` / `setVersionsB([])`
- Currently only fetches when instance truthy

**Acceptance:** Clearing instance clears version dropdown.

---

### Issue 23: Overlap Reactive Feedback
**File:** `SettingsRail.tsx` (lines 118, 263)  
**Spec:** [SPEC-023](./specs/SPEC-023-overlap-feedback.md)

**Requirements:**
- When `tileSize` changes, if `overlap >= tileSize`:
  - Auto-clamp: `setOverlap(Math.max(0, tileSize - 1))`
  - Show transient inline alert: "Overlap adjusted to max for new tile size"
- Or: disable Overlap field when tileSize=0 (no tiling)

**Acceptance:** Overlap never invalid; user informed of auto-adjust.

---

### Issue 25: Diff View Misleading Image
**File:** `ComparisonPanel.tsx` (lines 507-511)  
**Spec:** [SPEC-025](./specs/SPEC-025-diff-placeholder.md)

**Requirements:**
- Difference view: show "Difference view requires both models to complete" placeholder
- Do NOT show Model A or B image
- When both done: compute `|A-B|` on backend or client (future)
- For now: keep placeholder; hide ImageViewer

**Acceptance:** No misleading single-model image in diff view.

---

### Issue 26: Hidden Range Input Blocks Knob
**File:** `ComparisonPanel.tsx` (lines 273-287)  
**Spec:** [SPEC-026](./specs/SPEC-026-range-zindex.md)

**Requirements:**
- Remove `zIndex: 30` from hidden range input
- Keep `opacity: 0`, `pointerEvents: "none"`
- Knob at zIndex 21 should be clickable
- Range input only for screen readers — position off-screen

**Acceptance:** Knob draggable; screen reader can still use range.

---

### Issue 27: Epoch Change Silent Fail
**File:** `ModelPanel.tsx` (lines 177-185)  
**Spec:** [SPEC-027](./specs/SPEC-027-epoch-fail.md)

**Requirements:**
- If `entry` not found: show inline error "Checkpoint not found"
- Log warning to console
- Don't silently return

**Acceptance:** User sees feedback if checkpoint missing.

---

### Issue 28: BatchItem Cancelled Status Type
**Files:** `BatchQueue.tsx` (line 112), `inferenceStore.ts` (line 19)  
**Spec:** [SPEC-028](./specs/SPEC-028-cancelled-type.md)

**Requirements:**
- Check `BatchItem.status` type includes `"cancelled"`
- It does (line 19): `"pending" | "running" | "completed" | "failed" | "cancelled"` ✅
- Verify `updateBatchItem` accepts it
- No code change needed — just verify

**Acceptance:** TypeScript compiles; cancel works.

---

---

## Phase 4: Polish & Testing (P2)

### Issue 12: Touch Target Sizes
**Files:** `ComparisonPanel.tsx` (knob 32×32), `BatchQueue.tsx` (icons 24×24)  
**Spec:** [SPEC-012](./specs/SPEC-012-touch-targets.md)

**Requirements:**
- ComparisonPanel knob: 44×44px minimum (increase from 32)
- BatchQueue icon buttons: 44×44px hit area (add padding)
- Use `:before` pseudo-element for expanded hit area if visual size must stay small

**Acceptance:** All interactive elements meet 44×44pt minimum.

---

### Issue 13: Dropdown Loading Skeletons
**Files:** `ModelPanel.tsx`, `CompareModels.tsx`  
**Spec:** [SPEC-013](./specs/SPEC-013-dropdown-skeleton.md)

**Requirements:**
- While `instances`/`versions` empty and loading: show 3 skeleton options in dropdown
- Use existing `.skeleton` class from `theme.css`
- Remove skeleton when data arrives

**Acceptance:** No empty dropdown flash; skeleton shows during fetch.

---

### Issue 14: Reduced Motion in Slider
**File:** `ComparisonPanel.tsx` (line 216)  
**Spec:** [SPEC-014](./specs/SPEC-014-reduced-motion.md)

**Requirements:**
- Replace inline `transition: "transform 0.1s ease-out"` with:
  ```ts
  transition: `transform var(${motion-fast}) var(--ease-out)`
  ```
- Global `prefers-reduced-motion` in tokens.css will override to 0.01ms

**Acceptance:** Slider handle respects reduced motion.

---

### Issue 15: Pulse Keyframes
**File:** `BatchQueue.tsx` (line 17), add to CSS  
**Spec:** [SPEC-015](./specs/SPEC-015-pulse-keyframes.md)

**Requirements:**
- Add to `ScreenInference.css` or `theme.css`:
  ```css
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
  }
  ```
- Or remove animation if not critical

**Acceptance:** Running status icon pulses.

---

### Issue 29: BatchQueue Virtualization
**File:** `BatchQueue.tsx`  
**Spec:** [SPEC-029](./specs/SPEC-029-virtualization.md)

**Requirements:**
- Add `react-window` dependency
- Replace `.map()` with `FixedSizeList` or `VariableSizeList`
- Item height ~60px → render ~10 items at a time
- Keep 100+ items performant

**Acceptance:** 500-item batch queue scrolls at 60fps.

---

### Issue 30: Pulse Animation Defined (Duplicate of 15)
**Already covered in SPEC-015**

---

### Issue 31-35: Test Coverage
**New Files:** `ComparisonPanel.test.tsx`, `BatchQueue.test.tsx`, `CompareSettingsPanel.test.tsx`, `ModelPanel.test.tsx`, `ImageViewer.test.tsx`  
**Spec:** [SPEC-TEST](./specs/SPEC-TEST-coverage.md)

**Requirements:**
- `ComparisonPanel`: slider drag, keyboard, view modes, single/compare
- `BatchQueue`: render, actions, virtualization
- `CompareSettingsPanel`: instance/version cascade, shared config
- `ModelPanel`: version/run-checkpoint cascades, preselect
- `ImageViewer`: zoom, pan, download, error, OOM
- `DropZone`: Firefox file.path, 100MP validation

**Acceptance:** `npm test` passes; coverage >80% for new components.

---

---

## Dependency Graph

```mermaid
graph TD
    SPEC-001 --> SPEC-007
    SPEC-001 --> SPEC-013
    SPEC-001 --> SPEC-022
    SPEC-LI-1 --> SPEC-LI-3
    SPEC-LI-2 --> SPEC-LI-4
    SPEC-004 --> SPEC-016
    SPEC-016 --> SPEC-017
    SPEC-024 --> SPEC-025
    SPEC-011 --> SPEC-012
```

**Critical Path:** SPEC-001 → SPEC-007/SPEC-013/SPEC-022 (Dropdown fixes enable dependent components)  
**Parallelizable:** LI-1, LI-2, LI-3, LI-4 (all independent)  
**Blockers:** SPEC-024 needs store change (already has `activeJobIdB`)

---

## File Touch Map

| File | Specs Touching |
|------|----------------|
| `Dropdown.tsx` | SPEC-001, SPEC-013 |
| `ComparisonPanel.tsx` | SPEC-002, SPEC-004, SPEC-006, SPEC-014, SPEC-016, SPEC-025, SPEC-026, SPEC-LI-1 |
| `ScreenInference.tsx` | SPEC-003, SPEC-008, SPEC-010, SPEC-011, SPEC-018, SPEC-024, SPEC-LI-1 |
| `ImageViewer.tsx` | SPEC-017, SPEC-LI-1, SPEC-LI-3 |
| `DropZone.tsx` | SPEC-019, SPEC-LI-2, SPEC-LI-4 |
| `ModelPanel.tsx` | SPEC-005, SPEC-013, SPEC-021, SPEC-027 |
| `SettingsRail.tsx` | SPEC-007, SPEC-023, SPEC-LI-4 |
| `CompareSettingsPanel.tsx` | SPEC-007, SPEC-022, SPEC-LI-4 |
| `CompareModels.tsx` | SPEC-013 |
| `CollapsibleSection.tsx` | SPEC-009 |
| `NumberInput.tsx` | SPEC-020 |
| `BatchQueue.tsx` | SPEC-012, SPEC-015, SPEC-028, SPEC-029 |
| `ScreenInference.css` | SPEC-005, SPEC-011, SPEC-015 |
| `downsample.ts` (new) | SPEC-LI-2, SPEC-LI-3, SPEC-LI-4 |
| Test files (new) | SPEC-TEST |

---

## Execution Order Recommendation

### Week 1: P0 Crash/Accessibility
- Day 1-2: SPEC-001 (Dropdown ARIA) — enables everything else
- Day 2-3: SPEC-002, SPEC-003, SPEC-004 (Contrast, Skip, Keyboard)
- Day 3-4: SPEC-LI-1, SPEC-LI-2, SPEC-LI-3, SPEC-LI-4 (Large image — can parallelize)
- Day 4-5: SPEC-016, SPEC-017, SPEC-018, SPEC-019, SPEC-021, SPEC-024 (Touch, Guards, Race, Dual-job)

### Week 2: P1 Bugs
- Day 1: SPEC-005, SPEC-006, SPEC-007, SPEC-009, SPEC-010 (CSS, Tabs, NumberInput, Collapsible, Error)
- Day 2: SPEC-011, SPEC-020, SPEC-022, SPEC-023, SPEC-025, SPEC-026, SPEC-027 (Responsive, Blur, Clear, Overlap, Diff, Range, Epoch)
- Day 3: SPEC-012, SPEC-014, SPEC-015 (Touch targets, Reduced motion, Pulse)
- Day 4: SPEC-029 (Virtualization — if react-window approved)
- Day 5: Buffer/integration testing

### Week 3: P2 Polish & Tests
- SPEC-013 (Skeletons), SPEC-TEST (all test files)
- Cross-browser testing (Firefox, Safari, Chrome, Tauri)
- Accessibility audit (axe-core, manual screen reader)
- Performance profiling (100MP image, 500-item batch)

---

## Risk Register

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Dropdown ARIA breaks existing uses | High | High | Feature flag + canary (ModelPanel first) + contract tests for all 8+ usages |
| Touch events conflict with mouse | Medium | Medium | Test both; use `pointer events` polyfill |
| `createImageBitmap` Safari <16.4 lacks support | High | High | Fallback to `Image` + canvas in `downsample.ts` / `imageUtils.ts` |
| Dual-job SSE: connection exhaustion (client + server) | High | High | Spike backend first; mandate polling fallback; document nginx limits |
| `createImageBitmap` OOM on >100MP pre-downsample | Medium | High | Server-side preview primary; ImageDecoder progressive decode; size check before decode |
| Dropdown ARIA regression across 8+ consumers | High | High | Feature flag + canary (ModelPanel first) + contract tests |
| Bundle size creep from `react-window` + deps | Medium | Medium | CSS-only virtualization primary; CI gate <10KB; audit current bundle |
| Tauri file dialog vs web input inconsistency | Medium | Medium | Explicit web/Tauri path separation in SPEC-019; test both daily |
| Backend diff endpoint not designed | High | Blocker | Remove SPEC-025 from P0; spec `/api/diff` endpoint if needed |
| `tokens.css`/`theme.css` tokens missing | High | Blocker | Document/verify all CSS custom properties before SPEC-002/003/014 |
| Store `activeJobIdB` schema unverified | High | Blocker | Quote actual type definition from `inferenceStore.ts` |

---

## Definition of Done

- [ ] All 37 remediation tasks implemented and code-reviewed (2 verification checkpoints confirmed)
- [ ] `npm test` passes (including new tests)
- [ ] `npm run typecheck` passes
- [ ] axe-core@4.8+ automated accessibility: 0 violations on critical paths (dropdown, slider, modal)
- [ ] Manual screen reader test: NVDA + VoiceOver — all SPEC-XXX acceptance criteria verified by tester
- [ ] 100MP image loads without crash (Single mode, Batch mode, Compare mode — each tested)
- [ ] 500-item batch queue scrolls at 60fps (if SPEC-029 implemented; else CSS-only windowing verified)
- [ ] Touch works on iOS Safari 16+ / Android Chrome 100+
- [ ] Keyboard-only navigation complete (all SPEC-XXX keyboard criteria met)
- [ ] Reduced motion respected everywhere (axe-core + manual verification)
- [ ] No console errors/warnings in dev
- [ ] Bundle size increase < 20KB gzipped (measured against `npm run build` baseline commit)

---

## Next Steps

1. **Backend SSE Spike** — Confirm `workers.py` supports concurrent SSE for same client (1-2 days)
2. **SPEC Template Rewrite** — Add "Alternatives Considered", "Goals & Non-Goals", "Risks & Mitigations" to all 39 SPECs (use `docs/specs/TEMPLATE.md`)
3. **Fix Phase Ordering** — SPEC-024 moved to Phase 2 (done); verify dependency graph
4. **Store Schema** — `previewPath` added to `CompareModelConfig`, `setActiveJobIdB` added (done)
5. **Calibrate Definition of Done** — Add measurement baselines, confidence intervals, version pins (done)
6. **Set up tracking** — GitHub issues or project board with SPEC template
7. **Begin Phase 1** with SPEC-001 (Dropdown ARIA) — critical path for 4 dependent specs