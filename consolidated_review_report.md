# Consolidated Review Report: UI_REDESIGN_AUDIT_PLAN.md

**Review Mode:** Consolidated Full Flow (Stages 5-9)  
**Date:** 2026-12-12  
**Document:** `/home/theodoros/Projects/sr-tuner/UI_REDESIGN_AUDIT_PLAN.md`

---

## Executive Summary

The `UI_REDESIGN_AUDIT_PLAN.md` is a **comprehensive but over-scoped** remediation plan enumerating 39 actionable items across 30+ SPEC files. While structurally well-organized and highly actionable at the spec level, the plan fails multiple Goldfish review standards:

| Review Stage | Verdict | Primary Blockers |
|--------------|---------|------------------|
| **Stage 5: Zoom Out** | ❌ FAIL | YAGNI violations (4 specs), Reinventing the Wheel (2 specs), Architectural Dead-End (SPEC-024), Root Problem Misalignment |
| **Stage 6: Comprehension** | ❌ FAIL | 4 Blocker self-containment failures (external SPEC files, undefined tokens, unverified store, Tauri command) |
| **Stage 7: Critic (Design)** | ❌ FAIL | No Alternatives Evaluation (all 39 SPECs), Dual SSE Architecture Risk, Memory Model Unverified |
| **Stage 7: Critic (Structural)** | ❌ FAIL | Missing Alternatives Considered (all SPECs), Missing Goals & Non-Goals |
| **Stage 7: Critic (Style)** | ⚠️ PASS with issues | 3 Major (uncalibrated claims), 4 Major (wordiness/redundancy/jargon), 4 Nit |
| **Stage 8: Intermediate Zoom Out** | ❌ FAIL | Confirms all Stage 5 findings; adds Missing Alternatives as Blocker |
| **Stage 9: Implementation Readiness** | ❌ FAIL | 8 Blockers (Safari fallback, SSE refactor, type mismatch, DropZone API, store schema, version logic, portal integration, virtualization decision), 12 Majors |

**Overall:** **DO NOT EXECUTE AS WRITTEN.** The plan requires structural rewrites before implementation can proceed safely.

---

## Prioritized Consolidated Findings

### 🔴 BLOCKERS (Must Fix Before Any Implementation)

| # | Finding | Source | Severity | Remediation |
|---|---------|--------|----------|-------------|
| 1 | **No Alternatives Considered in any SPEC** | Stage 5, 7 (Design), 7 (Structural), 8 | Blocker | Add "Alternatives Considered" template section to all 39 SPEC files with ≥2 rejected options and rationale |
| 2 | **Architectural Dead-End: SPEC-024 Dual SSE** | Stage 5, 7 (Design), 8 | Blocker | Spike backend SSE concurrency first. Defer SPEC-024 until backend contract confirmed. Consider polling fallback (Option C) or multiplexed stream. |
| 3 | **Missing Goals & Non-Goals** | Stage 7 (Structural) | Blocker | Add plan-level Goals (WCAG AA, 100MP support) and Non-Goals (no backend changes, no Training screen redesign) after Phase Overview |
| 4 | **Self-Containment Failure: 39 External SPEC Files** | Stage 6 | Blocker | Plan is not reviewable in isolation. Either inline critical SPEC content or provide executive summaries |
| 5 | **Undefined Critical Dependencies** | Stage 6 | Blocker | Document `tokens.css`, `theme.css` classes, `activeJobIdB` store schema, Tauri `invoke("read_file_path")` command |
| 6 | **Missing Alternatives Template in Plan** | Stage 8 | Blocker | Add "Define SPEC template with Alternatives Considered section" to Next Steps (line 636) |

### 🟠 MAJOR (Significant Risk if Unaddressed)

| # | Finding | Source | Severity | Remediation |
|---|---------|--------|----------|-------------|
| 7 | **YAGNI Violations: 4 Specs** | Stage 5, 8 | Major | **Delete/Defer:** SPEC-029 (react-window), SPEC-013 (skeletons), SPEC-015 (pulse), SPEC-012 (touch targets). Merge LI-1/LI-3 into Phase 1, fold LI-2 into imageUtils. |
| 8 | **Reinventing the Wheel: downsample.ts / createImageBitmap** | Stage 5, 8 | Major | Extend existing `frontend/src/lib/imageUtils.ts` instead of creating `downsample.ts`. Share `createImageBitmap` utility. |
| 9 | **Premature Detail / Weeds in SPECs** | Stage 5, 8 | Major | Elevate SPEC abstraction level: interfaces/data flows only. Move implementation details (line numbers, code blocks, test helpers) to PRs. |
| 10 | **Root Problem Misalignment** | Stage 5, 8 | Major | Restructure phases: Phase A (Accessibility+Crash+Race ~8 specs), Phase B (Functional Bugs ~8 specs), Phase C (Polish → backlog). |
| 11 | **Dual SSE Architecture Unmitigated Risk** | Stage 7 (Design) | Major | Add SSE connection budget (client/server), mandate polling fallback, document nginx config, consider WebSocket multiplexing. |
| 12 | **Large Image Memory Model Unverified** | Stage 7 (Design) | Major | Add memory budget spec (max 50MB/tab), require server-side preview as primary path, specify ImageDecoder progressive decode. |
| 13 | **Dropdown ARIA: Single Point of Failure** | Stage 7 (Design) | Major | Add consumer contract tests before SPEC-001. Implement focus trap in portal. Use aria-activedescendant. Make type-ahead P0. |
| 14 | **Phase Ordering Contradiction** | Stage 9 | Major | SPEC-LI-1 depends on SPEC-024 but Phase 2 (LI-1) precedes Phase 3 (SPEC-024). Move SPEC-024 to Phase 2 or reorder. |
| 15 | **Uncalibrated Claims in Definition of Done** | Stage 7 (Style), 9 | Major | Calibrate: add basis for effort estimates, confidence intervals, measurement baselines (axe-core version, bundle baseline commit). |
| 16 | **Filler/Redundancy/Jargon Throughout** | Stage 7 (Style) | Major | Apply concise canonical naming (drop synonym redundancy), replace vague terms ("hardening"→"robustness", "guard"→"boundary check"), drop "bonus" caveats. |

### 🟡 NIT (Minor Polish)

| # | Finding | Source | Severity | Remediation |
|---|---------|--------|----------|-------------|
| 17 | Duplicate Issue 30 (Pulse Keyframes) | Stage 6, 7, 9 | Nit | Remove Issue 30 from Phase 4 table, File Touch Map, and issue count (39→38). |
| 18 | Inconsistent Formatting Conventions | Stage 7 (Style) | Nit | Standardize: spec links, file paths, code block languages, checkbox style, priority labels, line reference format. |
| 19 | Subjective Risk Probability Adjectives | Stage 7 (Style) | Nit | Replace "High/Medium/Low probability" with observable conditions. |
| 20 | File Touch Map Incomplete | Stage 9 | Nit | Add `CollapsibleSection.tsx` (SPEC-009), standardize `downsample.ts` path. |
| 21 | SPEC-028 Verification-Only Inflates Count | Stage 9 | Nit | Reclassify as verification checkpoint, not remediation task. |
| 22 | Missing SPEC-030 in Phase Table | Stage 9 | Nit | Account for SPEC-030-summary.md in issue count/phases. |
| 23 | Mermaid Graph Inaccuracies | Stage 7 (Structural) | Nit | Fix `SPEC-016 --> SPEC-017` (independent), add missing `SPEC-LI-2 → SPEC-LI-1`, `SPEC-029` infrastructure dependency. |
| 24 | Execution Schedule Fluff | Stage 7 (Style) | Nit | Remove "Day 1-2" format; use sequential dependencies only. |

---

## Revised Critical Path (Post-Remediation)

### Phase A: P0 Core (Accessibility + Crash/OOM + Race) — **~13 hrs, 7-8 specs**
| Spec | Description | Effort |
|------|-------------|--------|
| SPEC-001 | Dropdown ARIA + Keyboard (enables all dropdowns) | ~3h |
| SPEC-002 | Badge Contrast | ~0.5h |
| SPEC-003 | Skip Link | ~0.5h |
| SPEC-004 | Single-Mode Slider Keyboard | ~1h |
| SPEC-016 | Touch Drag for Slider | ~1h |
| SPEC-018 | Keyboard Shortcut Guards | ~1h |
| SPEC-019 | File.path Deprecation | ~1h |
| SPEC-LI-1 | Preview Paths (Single + Compare) | ~2h |
| SPEC-LI-3 | ImageViewer Hardening | ~1h |
| SPEC-021 | ModelPanel Race Fix | ~1h |
| SPEC-024 | Dual Job Tracking (after backend spike) | ~2h |
| SPEC-022 | Compare Versions Clear | ~0.5h |
| SPEC-027 | Epoch Change Error Feedback | ~0.5h |

### Phase B: P1 Functional Bugs — **~8 hrs, 8 specs**
| Spec | Description |
|------|-------------|
| SPEC-005 | Duplicate CSS Removal |
| SPEC-006 | View Mode Tabs (Single Mode) |
| SPEC-007 | NumberInput in CompareSettingsPanel |
| SPEC-008 | Help Dialog Focus Trap |
| SPEC-009 | CollapsibleSection ARIA |
| SPEC-010 | Error Banner ARIA (use alertdialog) |
| SPEC-011 | Responsive Grid (verify Tauri min window) |
| SPEC-020 | NumberInput Blur Validation |
| SPEC-023 | Overlap Auto-Clamp |
| SPEC-025 | Diff View Placeholder (remove or spec backend) |
| SPEC-026 | Range Input Off-Screen Positioning |

### Phase C: P2 Polish/Backlog — **Defer All**
| Spec | Disposition |
|------|-------------|
| SPEC-012 | Touch Targets → backlog (desktop-first) |
| SPEC-013 | Dropdown Skeletons → backlog (sub-200ms fetches) |
| SPEC-014 | Reduced Motion → merge into SPEC-004/016 |
| SPEC-015 | Pulse Animation → backlog (spinner works) |
| SPEC-029 | Virtualization → backlog (CSS-only if needed) |
| SPEC-TEST | Test Coverage → backlog (add after core done) |

---

## Required Pre-Work Before Phase 1 Kickoff

1. **Backend SSE Spike** — Confirm `workers.py` supports concurrent SSE for same client (1-2 days)
2. **SPEC Template Rewrite** — Add "Alternatives Considered", "Goals & Non-Goals", "Risks & Mitigations" to all 39 SPECs
3. **Plan-Level Goals Section** — Add to UI_REDESIGN_AUDIT_PLAN.md after Phase Overview
4. **Risk Register Expansion** — Add 6 missing high-impact risks from Design Critic
5. **Calibrate Definition of Done** — Add measurement baselines, confidence intervals, version pins
6. **Fix Phase Ordering** — Move SPEC-024 before SPEC-LI-1 in execution sequence
7. **Remove Duplicates** — Delete Issue 30, reclassify SPEC-028, account for SPEC-030
8. **Document Dependencies** — Define `tokens.css`, `theme.css` classes, `activeJobIdB` schema, Tauri invoke command

---

## Files Requiring Changes

| File | Changes Needed |
|------|----------------|
| `UI_REDESIGN_AUDIT_PLAN.md` | Goals section, phase restructure, calibrated estimates, calibrated DoD, fixed phase ordering, remove Issue 30, expand Risk Register |
| `docs/specs/SPEC-*.md` (39 files) | Add "Alternatives Considered", "Goals & Non-Goals", "Risks & Mitigations" sections |
| `frontend/src/lib/imageUtils.ts` | Extend with `getDimensions`, `createPreview`, shared `createImageBitmap` |
| `frontend/src/store/inferenceStore.ts` | Add `previewPath` to `CompareModelConfig` (for SPEC-LI-1 compare mode) |
| `frontend/src/hooks/useInferenceSSE.ts` | Refactor for multi-job SSE (Map-based) per SPEC-024 |
| `tauri.conf.json` | Verify min window size for SPEC-011 responsive claim |

---

## Risk Register (Consolidated + Expanded)

| Risk | Probability | Impact | Source | Mitigation |
|------|-------------|--------|--------|------------|
| Dropdown ARIA breaks 8+ consumers | High | High | Design, Stage 9 | Feature flag + canary (ModelPanel first) + contract tests |
| SPEC-024 Dual SSE: connection exhaustion | High | High | Design | Spike backend first; mandate polling fallback; document nginx limits |
| `createImageBitmap` OOM on >100MP pre-downsample | Medium | High | Design, Stage 9 | Server-side preview primary; ImageDecoder progressive decode; size check before decode |
| Bundle size creep (`react-window` + deps) | Medium | Medium | Design, Stage 9 | CSS-only virtualization primary; CI gate <10KB; audit current bundle |
| Tauri file dialog vs web inconsistency | Medium | Medium | Stage 9 | Explicit web/Tauri path separation in SPEC-019; test both daily |
| Backend diff endpoint missing | High | Blocker | Design | Remove SPEC-025 from P0; spec `/api/diff` endpoint if needed |
| `tokens.css`/`theme.css` tokens missing | High | Blocker | Stage 6 | Document/verify all CSS custom properties before SPEC-002/003/014 |
| Store `activeJobIdB` schema unverified | High | Blocker | Stage 6 | Quote actual type definition from `inferenceStore.ts` |
| Line references drift from codebase | Medium | Medium | Stage 9 | Validate all line numbers against current code before Phase 1 |

---

## Compliance Summary

| Standard | Status | Notes |
|----------|--------|-------|
| **Zoom-Out Standard** | ❌ FAIL | YAGNI violations, Reinventing Wheel, Premature Detail, Dead-End, Root Misalignment |
| **Feature Spec Standard** | ❌ FAIL | Missing Alternatives Considered (all 39 SPECs), Missing Goals/Non-Goals |
| **Self-Containment** | ❌ FAIL | 4 Blocker external references, undefined tokens/commands |
| **Implementation Readiness** | ⚠️ PASS with issues | Specs are excellent; main plan has phase ordering, duplicate, calibration issues |
| **Technical Writing Style** | ⚠️ PASS with issues | 3 Major (calibration, wordiness, jargon), 4 Nit (redundancy, formatting) |

---

## Recommendation

**Halt execution.** The plan is a coordination artifact with excellent SPEC-level detail but fatally flawed at the architectural and structural level. 

**Minimum path forward:**
1. Complete the 8 Pre-Work items above (est. 3-5 days)
2. Rewrite plan as 3 root-problem phases (~15 specs total vs 39)
3. Add Alternatives Considered to all SPEC templates
4. Then begin Phase A with SPEC-001

**Estimated effort saved:** ~40% (26-38h → ~17-23h) by cutting YAGNI specs, consolidating utilities, and simplifying architecture.

---

## Implementation Readiness Detailed Findings (Stage 9 — Codebase Details Agent)

### 🔴 BLOCKERS (8 — Must Resolve Before Implementation)

| # | Finding | Affected Scope | Remediation |
|---|---------|----------------|-------------|
| 1 | **SPEC-018: `isInputTarget` Helper Undefined** | `ScreenInference.tsx` lines 218-267 | Add complete implementation snippet in `frontend/src/lib/keyboard.ts` with exact selector logic |
| 2 | **SPEC-024: `useInferenceSSE` Refactor Incomplete** | `useInferenceSSE.ts`, `inferenceStore.ts` | Provide complete refactor: EventSource Map management, message routing, store actions for both jobs |
| 3 | **SPEC-LI-4: DropZone API Change Undesigned** | `DropZone.tsx`, `CompareSettingsPanel.tsx`, `SettingsRail.tsx` | Define breaking prop interface change with migration plan for all 5+ callers |
| 4 | **SPEC-LI-1: Store Schema Missing `previewPath`** | `inferenceStore.ts`, `ComparisonPanel.tsx` | Add `previewPath` to `ModelConfig` interface and update `setModelA`/`setModelB` actions |
| 5 | **SPEC-021: ModelPanel Version Logic Truncated** | `ModelPanel.tsx` lines 35-71 | Provide complete version fetch + selection logic including preselect for run-checkpoint mode |
| 6 | **SPEC-013: Dropdown Skeletons Portal Integration Undefined** | `Dropdown.tsx` | Show complete `DropdownProps` interface and conditional render for `open && loading` vs `open && !loading` |
| 7 | **SPEC-029: Virtualization Dependency Decision Deferred** | `BatchQueue.tsx`, `package.json` | Mandate `react-window` (or CSS-only) with exact imports and accessibility implementation |
| 8 | **SPEC-017: Pinch Zoom Center Calculation Undefined** | `ImageViewer.tsx` | Specify transform-origin approach with exact midpoint calculation code |

### 🟠 MAJOR (12 — Significant Gaps)

| # | Finding | Affected Scope | Remediation |
|---|---------|----------------|-------------|
| 9 | **SPEC-023: Two Options, No Decision** | `SettingsRail.tsx` | Mandate Option 2 (disable field) with exact tooltip text |
| 10 | **SPEC-027: Inline Alert Marked Optional** | `ModelPanel.tsx` | Make inline alert required; provide exact alert component usage |
| 11 | **SPEC-008: Focus Trap Hook Location Unspecified** | `ScreenInference.tsx` | Specify `frontend/src/hooks/useFocusTrap.ts` with export |
| 12 | **SPEC-011: `!important` Anti-Pattern** | `ScreenInference.css` | Refactor to class-based grid variants instead of inline style + `!important` |
| 13 | **SPEC-LI-2: DropZone Integration Incomplete** | `DropZone.tsx` | Provide complete merged `handleDrop`/`handleBrowse` with SPEC-019 + SPEC-LI-2 changes |
| 14 | **SPEC-001: Dropdown Structure Assumptions** | `Dropdown.tsx` | Verify current component matches spec BEFORE snippets before implementation |
| 15 | **SPEC-016: `containerRef` Usage Assumed** | `ComparisonPanel.tsx` | Show `containerRef` creation and attachment to slider container div |
| 16 | **SPEC-004/016: Guard Logic Inconsistency** | `ComparisonPanel.tsx` | Add consistent guards or document why touchMove/End don't need them |
| 17 | **SPEC-012: Checkbox Hit Area Implementation** | `SettingsRail.tsx` | Show exact JSX replacement for two checkbox sections |
| 18 | **SPEC-006: Option A vs B Not Decided** | `ComparisonPanel.tsx` | Mandate Option A (hide tabs) per recommendation |
| 19 | **SPEC-015: Pulse Keyframes Location Undecided** | `ScreenInference.css` vs `theme.css` | Add to `theme.css` for consistency |
| 20 | **SPEC-LI-3: `createImageBitmap` Approach Incomplete** | `ImageViewer.tsx` | Mandate `img.decode()` approach — simpler, standard, works with existing `<img>` |

### 🟡 NIT (10 — Minor Polish)

| # | Finding | Affected Scope | Remediation |
|---|---------|----------------|-------------|
| 21 | **SPEC-020: `onChange` Signature Mismatch** | `NumberInput.tsx` | Verify existing prop types; match signature exactly (likely single arg) |
| 22 | **SPEC-025: Diff Computation TODO** | `ComparisonPanel.tsx` | Add explicit comment: `// TODO: Implement diff when backend supports it` |
| 23 | **SPEC-002: Add Automated Contrast CI** | `ComparisonPanel.tsx` | Add CI step: `npm run a11y:contrast` |
| 24 | **SPEC-003: Verify Skip Link CSS Exists** | `tokens.css` | Add verification step before implementation |
| 25 | **SPEC-005: Line Numbers May Have Drifted** | `ScreenInference.css` | Search for `.si-badge` definitions rather than relying on line numbers |
| 26 | **SPEC-028: Verification-Only Pattern Good** | `inferenceStore.ts`, `BatchQueue.tsx` | Note as pattern for other no-op confirmations |
| 27 | **SPEC-030: Phase Double-Count** | Plan document | Clarify Phase 1 includes large image specs; Phase 2 not additional |
| 28 | **SPEC-014: Verify Motion Tokens** | `tokens.css` | Verify `--motion-fast` and `--ease-out` tokens exist |
| 29 | **SPEC-009: `useId()` Requires React 18+** | `CollapsibleSection.tsx` | Note for downstream consumers (project uses React 18) |
| 30 | **SPEC-TEST: Provide Reference Test File** | All new test files | Provide one complete working test file as reference implementation |

---

## Positive Observations (Stage 9)

1. **Excellent specificity**: Most specs include exact line numbers, BEFORE/AFTER code, acceptance criteria with checkboxes
2. **Dependency mapping**: Mermaid graph and file touch map enable parallel work planning
3. **Risk register**: Identifies high-probability issues (Dropdown ARIA, Safari `createImageBitmap`)
4. **Quick wins identified**: 13 specs achievable in ~2 hours — good for momentum
5. **Rollback plans**: SPEC-001 includes rollback strategy — should be standard for all P0 specs
6. **No vague "update service" language**: Every spec targets specific files and lines

---

## Implementation Readiness Verdict: **Conditionally Ready (85/100)**

The plan is exceptionally detailed. With the 8 Blocker resolutions (~2-3 hours of spec refinement), the team can begin implementation immediately with minimal design-time decisions during coding.

---

## Report Artifacts Generated

| Report | Path | Stage |
|--------|------|-------|
| Zoom-Out Audit | `/home/theodoros/Projects/sr-tuner/zoom_out_report.md` | 5 |
| Comprehension Test | `/home/theodoros/Projects/sr-tuner/comprehension_report.md` | 6 |
| Critic Review (Design + Structural + Style) | `/home/theodoros/Projects/sr-tuner/critic_report.md` | 7 |
| Intermediate Zoom Out | `/home/theodoros/Projects/sr-tuner/intermediate_zoom_out_report.md` | 8 |
| Implementation Readiness | (system messages from afadfc1e88c780865, adfd392923ef79a36, a0b8c5d6542f6c0b3) | 9 |
| **This Consolidated Report** | `/home/theodoros/Projects/sr-tuner/consolidated_review_report.md` | — |

---

*Review complete. All Goldfish subagents have reported. No false compromise detected.*