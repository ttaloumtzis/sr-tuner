# SPEC-TEST: Test Coverage for New/Modified Components

**Priority:** P2 (Medium)  
**Files:** New test files  
**Dependencies:** All specs above  
**Estimated Effort:** 4-6 hours

---

## Problem

New and modified components need test coverage to ensure correctness and prevent regressions.

---

## Goals & Non-Goals

**Goals:**
- 7 new test files created
- `npm test` passes (all tests green)
- Coverage >80% for new/modified components
- Tests run in CI (GitHub Actions)
- No flaky tests

**Non-Goals:**
- 100% coverage (unrealistic for UI)
- Visual regression testing (separate effort)
- E2E tests (Cypress/Playwright — separate effort)

---

## Required Test Files

### 1. `frontend/src/screens/inference/__tests__/ComparisonPanel.test.tsx`

**Coverage:**
- Single mode: slider renders, keyboard (ArrowLeft/Right/Escape), touch drag
- Compare mode: side-by-side, slider, diff view modes
- View mode switching
- Metrics display
- Preview vs full-res sources (SPEC-LI-1)
- Badge contrast (SPEC-002)
- Hidden range input accessibility (SPEC-026)

### 2. `frontend/src/screens/inference/__tests__/BatchQueue.test.tsx`

**Coverage:**
- Empty state rendering
- Item rendering with status icons
- Progress bar updates
- Actions: retry, cancel, remove, open
- Summary counts (completed/failed/avg time)
- Virtualization (SPEC-029) — if implemented
- Cancelled status type (SPEC-028)

### 3. `frontend/src/screens/inference/__tests__/CompareSettingsPanel.test.tsx`

**Coverage:**
- Model A/B instance/version cascade
- Shared config updates (format, tile, overlap, device, fp16)
- Output directory validation
- Run button enable/disable logic
- Instance clear clears versions (SPEC-022)
- Overlap max updates with tile size (SPEC-023)

### 4. `frontend/src/screens/inference/__tests__/ModelPanel.test.tsx`

**Coverage:**
- Version mode: instance → version cascade
- Run-checkpoint mode: instance → run → epoch cascade
- Preselected checkpoint handling
- Raw model path mode
- Race condition (SPEC-021) — mock async store changes
- Epoch change error (SPEC-027)

### 5. `frontend/src/components/ui/__tests__/ImageViewer.test.tsx`

**Coverage:**
- Zoom in/out/reset
- Pan drag
- Touch pinch/pan (SPEC-017)
- Download button
- Fullscreen button
- Metrics overlay
- Error state + OOM handling (SPEC-LI-3)
- ObjectURL cleanup (SPEC-LI-3)
- displaySrc vs src (SPEC-LI-1)

### 6. `frontend/src/components/ui/__tests__/DropZone.test.tsx` (extend existing)

**Coverage:**
- File drag-drop (Chrome/Firefox/Safari paths) (SPEC-019)
- File browse
- 100MP validation warning (SPEC-LI-2)
- Preview generation
- Clear button
- Tauri vs web fallback

### 7. `frontend/src/lib/__tests__/downsample.test.ts`

**Coverage:**
- `getImageDimensions` returns correct width/height
- `exceedsMaxMP` correct for various sizes
- `downsampleImage` returns blob + objectUrl ≤ maxDim
- `revokeObjectUrl` cleans up
- `formatMP` formatting

---

## Test Patterns

### Rendering with Providers
```tsx
import { render, screen, fireEvent, act } from "@testing-library/react";
import { useInferenceStore } from "../../store/inferenceStore";

const renderWithStore = (component: React.ReactElement) => {
  // Reset store before each test
  act(() => { useInferenceStore.getState().resetRun(); });
  return render(component);
};
```

### Mocking API
```tsx
vi.mock("../../lib/api", () => ({
  listInstances: vi.fn().mockResolvedValue([{ name: "model1", architecture: "rrdb", scale: 4 }]),
  getInstanceVersions: vi.fn().mockResolvedValue([{ tag: "v1", path: "/path", has_weights: true }]),
  // ...
}));
```

### Async Act Helpers
```tsx
const waitFor = (ms = 0) => act(async () => { await new Promise(r => setTimeout(r, ms)); });
```

### Touch Event Simulation
```tsx
fireEvent.touchStart(element, { touches: [{ clientX: 100, clientY: 100 }] });
fireEvent.touchMove(element, { touches: [{ clientX: 150, clientY: 100 }] });
fireEvent.touchEnd(element, { touches: [] });
```

### Keyboard Event Simulation
```tsx
fireEvent.keyDown(element, { key: "ArrowRight", shiftKey: true });
fireEvent.keyDown(element, { key: "Escape" });
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **E2E tests (Cypress)** | Full browser integration | Slower; flaky; separate effort |
| **Visual regression (Chromatic/Percy)** | Screenshot comparison | Separate effort; needs baseline |
| **100% coverage target** | Enforce 100% | Unrealistic for UI; diminishing returns |
| **Chosen: Unit + integration with RTL** | Testing Library + Vitest | Standard; fast; good coverage |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Flaky tests from async | Medium | High | Use `waitFor` + `act`; avoid fixed timeouts |
| Mock API drift | Medium | Medium | Centralized mock factory; version with API |
| Touch simulation flaky | Low | Medium | Use `fireEvent` with proper touch objects |
| CI timeout | Low | Medium | Parallel test runs; reasonable timeouts |

---

## Acceptance Criteria

- [ ] All 7 test files created
- [ ] `npm test` passes (all tests green)
- [ ] Coverage >80% for new/modified components
- [ ] No flaky tests
- [ ] Tests run in CI (GitHub Actions)
- [ ] TypeScript compiles in test files

---

## Implementation Order

1. `downsample.test.ts` — pure functions, easiest
2. `ImageViewer.test.tsx` — isolated component
3. `DropZone.test.tsx` — extend existing
4. `ComparisonPanel.test.tsx` — complex but critical
5. `ModelPanel.test.tsx` — complex cascades
6. `CompareSettingsPanel.test.tsx` — form interactions
7. `BatchQueue.test.tsx` — list + virtualization

---

## Related Specs

All specs — tests validate implementations.