## Comprehension Report: UI_REDESIGN_AUDIT_PLAN.md

---

### What problem does this document solve?

This document presents a complete remediation plan for 39 UI issues identified in an audit of the sr-tuner frontend. The issues span critical accessibility failures (ARIA attributes, color contrast, keyboard navigation), crash risks (race conditions, memory leaks with large images), visual/functional bugs (duplicate CSS, broken tabs, misleading diff views), and polish gaps (touch targets, reduced motion, test coverage). The plan organizes these into four prioritized phases with effort estimates, a dependency graph, file touch map, execution schedule, risk register, and definition of done criteria.

---

### What solution does it propose?

The solution is a phased implementation across approximately 26–38 hours of work: Phase 1 (P0, 8–12 hrs) fixes 10 critical accessibility and crash issues including dropdown ARIA, badge contrast, skip links, slider keyboard support, touch drag/zoom, keyboard shortcut guards, file.path deprecation, ModelPanel race condition, and dual-job tracking for compare mode. Phase 2 (P0, 4–6 hrs) handles large image support via preview-based rendering, client-side 100MP validation with downsampling, ImageViewer hardening (ObjectURL cleanup, lazy loading, OOM handling, async decode), and batch/compare validation. Phase 3 (P1, 6–8 hrs) addresses 14 visual/functional bugs: duplicate CSS, broken view mode tabs, raw number inputs, help dialog focus trap, collapsible ARIA, error banner alerts, responsive grid, NumberInput blur validation, stale version dropdowns, overlap feedback, misleading diff placeholder, range input z-index, epoch change silent fail, and cancelled status type verification. Phase 4 (P2, 8–12 hrs) polishes touch targets, dropdown skeletons, reduced motion, pulse keyframes, batch queue virtualization, and creates test coverage for five new test files targeting >80% coverage. A dependency graph identifies SPEC-001 (Dropdown ARIA) as the critical path blocker; large image specs (LI-1 through LI-4) are parallelizable. The plan recommends a three-week execution schedule with cross-browser and accessibility testing.

---

### Self-Containment Failures (Undefined Terms, Missing Context, Circular References)

| Severity | Affected Scope | Discrepancy Description & Rationale |
|----------|----------------|--------------------------------------|
| **Blocker** | All SPEC-XXX references (e.g., SPEC-001, SPEC-LI-1, SPEC-TEST) | The document references 39 external specification files in `./specs/` (e.g., `SPEC-001-dropdown-aria.md`, `SPEC-LI-1-previews.md`, `SPEC-TEST-coverage.md`) but **none of these spec files are included or summarized** in this document. A naive reader cannot verify requirements, acceptance criteria, or implementation details without reading 39 separate files. This is a fundamental self-containment failure — the plan is not reviewable in isolation. |
| **Blocker** | `tokens.css` skip-link rules (Issue 3, line 60) | References "tokens.css skip-link rules (already defined)" but `tokens.css` is not in the file touch map, not listed in git status, and not defined anywhere in the document. The reader cannot verify what styles exist or must be added. |
| **Blocker** | `invoke("read_file_path", { file })` Tauri command (Issue 19, line 131) | References a Tauri backend command `read_file_path` with no explanation of its existence, signature, or where it is defined. A reader unfamiliar with the Tauri backend cannot assess feasibility. |
| **Major** | `createImageBitmap` / `OffscreenCanvas` APIs (LI-2, LI-3) | Assumes knowledge of these Web APIs (browser support, fallback behavior). While standard, the document does not note Safari `createImageBitmap` limitations (referenced in Risk Register line 609) or required polyfills, leaving implementation ambiguity. |
| **Major** | `react-window` dependency (Issue 29, line 505) | Proposes adding `react-window` but does not state current project policy on new dependencies, whether it's already in `package.json`, or what version. Risk Register notes "~5KB gzipped" but no source for that figure. |
| **Major** | `prefers-reduced-motion` global override (Issue 14, line 476) | States "Global `prefers-reduced-motion` in tokens.css will override to 0.01ms" but `tokens.css` is not confirmed to exist or contain this rule. The override mechanism is assumed, not demonstrated. |
| **Major** | Store `activeJobIdB` (Issue 24, line 158) | Claims "store already has `activeJobIdB`" but the store schema is not shown. A reader cannot verify this field exists or its type. |
| **Major** | `BatchItem.status` type includes `"cancelled"` (Issue 28, line 19) | References `inferenceStore.ts` line 19 but does not quote the actual type definition. The checkmark "✅" assumes the reader can cross-reference a file not in scope. |
| **Major** | `theme.css` skeleton class (Issue 13, line 460) | References "existing `.skeleton` class from `theme.css`" but `theme.css` is not in the file touch map and its contents are unknown. |
| **Major** | `var(${motion-fast})` and `var(--ease-out)` CSS variables (Issue 14, line 474) | Uses CSS custom property syntax implying design tokens exist, but no token definitions are provided or linked. |
| **Major** | `downsample.ts` new module (LI-2, line 190) | Specifies three exported functions with signatures but no error handling contracts (e.g., what `getImageDimensions` returns on corrupt files, whether `downsampleImage` throws or returns null on OOM). |
| **Major** | "8+ dropdowns" in Risk Register (line 607) | Claims "Test all 8+ dropdowns after SPEC-001" but only 4 are named in Issue 1 (ModelPanel, SettingsRail, CompareSettingsPanel, CompareModels). The other 4+ are unidentified. |
| **Nit** | Mermaid dependency graph (lines 539–550) | Uses Mermaid syntax which may not render in all viewers. The graph references SPEC IDs without explaining what each SPEC does — it assumes the reader has memorized all 39 SPEC mappings from earlier sections. |
| **Nit** | "Phase 1: SPEC-001 → SPEC-007/SPEC-013/SPEC-022" (line 552) | The dependency arrow in the graph shows SPEC-001 → SPEC-007, SPEC-013, SPEC-022 but the text says "Dropdown fixes enable dependent components" without explaining *how* SPEC-007 (NumberInput), SPEC-013 (Dropdown skeletons), or SPEC-022 (Compare versions clear) depend on dropdown ARIA. The dependency rationale is opaque. |
| **Nit** | Duplicate Issue 15/30 (lines 482–496, 514–516) | Issue 30 explicitly states "Already covered in SPEC-015" but remains as a numbered entry. This creates confusion about total issue count (39 vs 38). |
| **Nit** | Missing issue numbers in phases | Phase 1 lists issues "1, 2, 3, 4, 16, 17, 18, 19, 21, 24" — issues 5–15, 20, 22, 23, 25–28 are absent with no explanation. Phase 3 starts at Issue 5 but skips 16–19, 21, 24. The numbering scheme is inconsistent and unexplained. |
| **Nit** | "LI-1, LI-2, LI-3, LI-4" vs "SPEC-LI-1" etc. | The phase overview uses "LI-1" but detail sections use "SPEC-LI-1". Inconsistent naming for the same items. |

---

### Summary

The document fails self-containment primarily because it **defers all detailed requirements to 39 external SPEC files** that are not included. A reviewer cannot evaluate completeness, correctness, or feasibility of any single issue without opening those files. Secondary gaps include undefined CSS tokens (`tokens.css`, `theme.css` classes), unverified store fields, assumed Tauri backend commands, and unspecified dependency policies. The plan is a coordination artifact, not a standalone specification.