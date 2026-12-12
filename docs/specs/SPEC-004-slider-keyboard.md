# SPEC-004: Single-Mode Slider Keyboard Support

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 66-86)  
**Dependencies:** None  
**Estimated Effort:** 30 minutes

---

## Problem

Keyboard handlers for the comparison slider only work in `compare` mode + `slider` view. Single mode (which also uses a slider) has no keyboard support.

```tsx
// Line 68 - CURRENT BUG
if (mode !== "compare" || viewMode !== "slider") return;
```

---

## Goals & Non-Goals

**Goals:**
- Single mode: ArrowLeft/Right moves splitter (-1%/+1%)
- Single mode: Shift+Arrow moves splitter 10%
- Single mode: Escape resets to 50%
- Compare mode (slider view): same keys work
- Compare mode (side-by-side/diff): keys correctly disabled
- Hidden `<input type="range">` accessible to screen readers in both modes

**Non-Goals:**
- Add new keyboard shortcuts (existing set sufficient)
- Modify compare mode side-by-side/diff behavior
- Change slider animation/transition (handled by SPEC-014)

---

## Requirements

### 1. Remove Mode Guard

Change line 68 from:
```tsx
if (mode !== "compare" || viewMode !== "slider") return;
```

To:
```tsx
// Single mode always uses slider; compare mode only in slider view
if (mode === "compare" && viewMode !== "slider") return;
```

### 2. Ensure Hidden Range Input Works in Both Modes

The hidden `<input type="range">` (lines 273-287) already has:
```tsx
onChange={(e) => onSplitterPctChange(Number(e.target.value))}
```

This works for both modes — no change needed.

### 3. Keyboard Shortcuts (Same for Both Modes)

| Key | Action |
|-----|--------|
| ArrowLeft | Move splitter -1% (min 2%) |
| ArrowRight | Move splitter +1% (max 98%) |
| Shift+ArrowLeft | Move splitter -10% |
| Shift+ArrowRight | Move splitter +10% |
| Escape | Reset to 50% |

Already implemented in `handleKeyDown` (lines 66-81) — just needs the guard fixed.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Separate handlers per mode** | Duplicate `handleKeyDown` for single vs compare | Code duplication; same logic applies to both |
| **Add `viewMode` to single mode** | Force single mode to have `viewMode="slider"` | Unnecessary state; single mode always uses slider |
| **Guard on component prop** | Pass `allowKeyboard` prop instead of mode check | More complex; guard is simple and correct |
| **Chosen: Invert guard logic** | Change `||` to `&&` and flip condition | Minimal change; correct logic; single mode always enabled |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Compare mode side-by-side/diff gets keyboard | Low | Medium | Guard explicitly checks `viewMode === "slider"` for compare mode |
| Hidden range input not accessible | Low | Medium | `<input type="range">` with `onChange` already works; verify with axe-core |
| Single mode slider has no `viewMode` prop | Low | Low | Guard correctly handles `viewMode` being undefined in single mode |
| Regression in compare mode slider | Low | Medium | Test compare mode slider view after change |

---

## Acceptance Criteria

- [ ] Single mode: ArrowLeft/Right moves slider
- [ ] Single mode: Shift+Arrow moves 10%
- [ ] Single mode: Escape resets to 50%
- [ ] Compare mode (slider view): same keys work
- [ ] Compare mode (side-by-side/diff): keys do nothing (correct)
- [ ] Hidden range input accessible to screen readers in both modes
- [ ] No regression in compare mode other views

---

## Implementation

Single line change in `ComparisonPanel.tsx` line 68.

---

## Related Specs

- **SPEC-016** (Touch Slider) — adds touch support to same handlers
- **SPEC-014** (Reduced Motion) — same component
- **SPEC-002** (Badge Contrast) — same file
- **SPEC-LI-1** (Previews) — same file