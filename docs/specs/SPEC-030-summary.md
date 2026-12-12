# SPEC-030: Implementation Summary & Tracking

**Generated:** 2026-12-09  
**Total Specs:** 30 (SPEC-001 through SPEC-029, SPEC-LI-1 through SPEC-LI-4, SPEC-TEST)  
**Status:** All specs created in `docs/specs/`

---

## Spec Index

| Spec | Title | Priority | Phase | File |
|------|-------|----------|-------|------|
| SPEC-001 | Dropdown ARIA + Keyboard | P0 | 1 | ✅ |
| SPEC-002 | Badge Contrast | P0 | 1 | ✅ |
| SPEC-003 | Skip Link | P0 | 1 | ✅ |
| SPEC-004 | Slider Keyboard | P0 | 1 | ✅ |
| SPEC-005 | Duplicate Badge CSS | P1 | 3 | ✅ |
| SPEC-006 | View Mode Tabs | P1 | 3 | ✅ |
| SPEC-007 | NumberInput in CompareSettings | P1 | 3 | ✅ |
| SPEC-008 | Help Dialog Focus Trap | P1 | 3 | ✅ |
| SPEC-009 | CollapsibleSection ARIA | P1 | 3 | ✅ |
| SPEC-010 | Error Banner Alert | P1 | 3 | ✅ |
| SPEC-011 | Responsive Grid | P1 | 3 | ✅ |
| SPEC-012 | Touch Targets | P2 | 4 | ✅ |
| SPEC-013 | Dropdown Skeletons | P2 | 4 | ✅ |
| SPEC-014 | Reduced Motion Slider | P2 | 4 | ✅ |
| SPEC-015 | Pulse Keyframes | P2 | 4 | ✅ |
| SPEC-016 | Touch Slider | P0 | 1 | ✅ |
| SPEC-017 | Touch ImageViewer | P0 | 1 | ✅ |
| SPEC-018 | Keyboard Guards | P0 | 1 | ✅ |
| SPEC-019 | File.path Deprecation | P0 | 1 | ✅ |
| SPEC-020 | NumberInput Blur | P2 | 4 | ✅ |
| SPEC-021 | ModelPanel Race | P0 | 1 | ✅ |
| SPEC-022 | Compare Versions Clear | P2 | 4 | ✅ |
| SPEC-023 | Overlap Feedback | P2 | 4 | ✅ |
| SPEC-024 | Dual Job Tracking | P0 | 1 | ✅ |
| SPEC-025 | Diff Placeholder | P2 | 4 | ✅ |
| SPEC-026 | Range Z-Index | P2 | 4 | ✅ |
| SPEC-027 | Epoch Change Error | P2 | 4 | ✅ |
| SPEC-028 | Cancelled Type Verify | P2 | 4 | ✅ |
| SPEC-029 | BatchQueue Virtualization | P2 | 4 | ✅ |
| SPEC-LI-1 | Single Mode Previews | P0 | 2 | ✅ |
| SPEC-LI-2 | 100MP Validation | P0 | 2 | ✅ |
| SPEC-LI-3 | ImageViewer Hardening | P0 | 2 | ✅ |
| SPEC-LI-4 | Batch/Compare Validation | P0 | 2 | ✅ |
| SPEC-TEST | Test Coverage | P2 | 4 | ✅ |

---

## Phase Breakdown

### Phase 1: Critical Accessibility & Crash Fixes (P0)
**Specs:** 001, 002, 003, 004, 016, 017, 018, 019, 021, 024, LI-1, LI-2, LI-3, LI-4  
**Total:** 14 specs  
**Est. Effort:** 8-12 hours

### Phase 2: Large Image Handling (P0)
**Specs:** LI-1, LI-2, LI-3, LI-4  
**Total:** 4 specs (included in Phase 1)  
**Est. Effort:** 4-6 hours

### Phase 3: Core Visual/Functional Bugs (P1)
**Specs:** 005, 006, 007, 008, 009, 010, 011, 020, 022, 023, 025, 026, 027, 028  
**Total:** 14 specs  
**Est. Effort:** 6-8 hours

### Phase 4: Polish & Testing (P2)
**Specs:** 012, 013, 014, 015, 029, TEST  
**Total:** 6 specs  
**Est. Effort:** 8-12 hours

---

## File Touch Summary

| File | Specs |
|------|-------|
| `Dropdown.tsx` | 001, 013 |
| `ComparisonPanel.tsx` | 002, 004, 006, 014, 016, 025, 026, LI-1 |
| `ScreenInference.tsx` | 003, 008, 010, 011, 018, 024, LI-1 |
| `ImageViewer.tsx` | 017, LI-1, LI-3 |
| `DropZone.tsx` | 019, LI-2, LI-4 |
| `ModelPanel.tsx` | 005, 013, 021, 027 |
| `SettingsRail.tsx` | 007, 023, LI-4 |
| `CompareSettingsPanel.tsx` | 007, 022, LI-4 |
| `CompareModels.tsx` | 013 |
| `CollapsibleSection.tsx` | 009 |
| `NumberInput.tsx` | 020 |
| `BatchQueue.tsx` | 012, 015, 028, 029 |
| `ScreenInference.css` | 005, 011, 015 |
| `downsample.ts` (new) | LI-2, LI-3, LI-4 |
| Test files (7 new) | TEST |

---

## Dependencies Graph

```
SPEC-001 (Dropdown) 
  → SPEC-007 (CompareSettings uses Dropdown)
  → SPEC-013 (Dropdown Skeletons)
  → SPEC-021 (ModelPanel uses Dropdown)
  → SPEC-022 (CompareSettings uses Dropdown)

SPEC-LI-1 (Previews) 
  → SPEC-LI-3 (ImageViewer uses displaySrc)
  → SPEC-024 (Dual Job Tracking provides preview paths)

SPEC-LI-2 (Validation) 
  → SPEC-LI-3 (uses revokeObjectUrl)
  → SPEC-LI-4 (Batch/Compare uses downsample.ts)

SPEC-004 (Slider Keyboard)
  → SPEC-016 (Touch Slider same handlers)

SPEC-024 (Dual Job)
  → SPEC-025 (Diff needs both outputs)
  → SPEC-LI-1 (Compare needs preview paths)
```

---

## Critical Path

**Week 1:** SPEC-001 → (007, 013, 021, 022 in parallel) + LI-1, LI-2, LI-3, LI-4 + 016, 017, 018, 019, 021, 024

**Week 2:** 005, 006, 007, 008, 009, 010, 011, 020, 022, 023, 025, 026, 027, 028

**Week 3:** 012, 013, 014, 015, 029, TEST

---

## Quick Wins (Can Do Immediately)

| Spec | Effort | Impact |
|------|--------|--------|
| SPEC-002 | 15 min | Fixes 3 contrast violations |
| SPEC-003 | 15 min | Adds skip link |
| SPEC-004 | 15 min | Enables keyboard slider |
| SPEC-005 | 10 min | Removes duplicate CSS |
| SPEC-006 | 10 min | Removes broken tabs |
| SPEC-007 | 15 min | Consistent NumberInput |
| SPEC-010 | 5 min | Error announcement |
| SPEC-014 | 5 min | Reduced motion |
| SPEC-015 | 5 min | Pulse animation |
| SPEC-022 | 10 min | Clear versions |
| SPEC-025 | 10 min | Diff placeholder |
| SPEC-026 | 10 min | Range z-index |
| SPEC-028 | 5 min | Verify type |

**Total Quick Wins:** ~2 hours for 13 specs

---

## Risk Items (Need Early Attention)

| Spec | Risk | Mitigation |
|------|------|------------|
| SPEC-001 | Dropdown ARIA breaks all dropdowns | Test all 8+ usages immediately after |
| SPEC-016/017 | Touch events conflict with mouse | Test both; use pointer events |
| SPEC-LI-2 | `createImageBitmap` Safari issues | Fallback to Image+canvas |
| SPEC-024 | Dual SSE complex | Start with polling fallback |
| SPEC-029 | react-window adds bundle | ~5KB gzipped, acceptable |

---

## Next Steps

1. **Review specs** with team
2. **Assign owners** per spec
3. **Create GitHub issues** from specs
4. **Start Phase 1** with SPEC-001 (Dropdown ARIA)
5. **Daily sync** on critical path items

---

## Completion Criteria

- [ ] All 30 specs implemented
- [ ] `npm test` passes (100% existing + new tests)
- [ ] `npm run typecheck` passes
- [ ] axe-core: 0 violations
- [ ] Manual a11y: NVDA + VoiceOver
- [ ] 100MP image loads without crash
- [ ] 500-item batch scrolls at 60fps
- [ ] Touch works iOS/Android
- [ ] Keyboard-only navigation complete
- [ ] Reduced motion respected
- [ ] Bundle size +<20KB gzipped