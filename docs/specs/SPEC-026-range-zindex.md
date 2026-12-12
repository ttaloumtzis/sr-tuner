# SPEC-026: Hidden Range Input Blocks Knob

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 273-287)  
**Dependencies:** None  
**Estimated Effort:** 10 minutes

---

## Problem

Hidden range input has `zIndex: 30` but `pointerEvents: "none"` — sits above knob (zIndex 21) and blocks clicks in some browsers.

---

## Goals & Non-Goals

**Goals:**
- Knob clickable in all browsers
- Screen reader can still access range input
- No visual change

**Non-Goals:**
- Remove range input (needed for screen reader accessibility)
- Change knob z-index
- Add new CSS tokens

---

## Requirements

### Fix: Off-Screen Positioning

```tsx
// ComparisonPanel.tsx lines 273-287:
<input
  type="range"
  min={2}
  max={98}
  value={splitterPct}
  onChange={(e) => onSplitterPctChange(Number(e.target.value))}
  className="si-range"
  style={{
    position: "absolute",
    left: -9999,
    width: 1,
    height: 1,
    opacity: 0,
    pointerEvents: "none",
    // zIndex removed entirely
  }}
/>
```

This keeps it accessible to screen readers but completely out of visual flow.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Lower zIndex to 10** | Below knob (21) but still in flow | Still in layout; may cause subtle issues |
| **Remove range input entirely** | Only mouse/keyboard handlers | Breaks screen reader accessibility |
| **`visibility: hidden`** | Keeps layout space | Still in accessibility tree but not accessible |
| **Chosen: Off-screen absolute positioning** | `left: -9999px; width: 1px; height: 1px` | Standard screen reader pattern; zero visual impact |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Screen reader can't find off-screen input | Low | Medium | Standard pattern; `opacity: 0` + off-screen works |
| Layout shift from 1px element | None | N/A | `position: absolute` removes from flow |
| Browser focuses off-screen element | Low | Medium | `tabIndex: -1` if needed; test with NVDA |

---

## Acceptance Criteria

- [ ] Knob clickable in all browsers
- [ ] Screen reader can still access range input
- [ ] No visual change
- [ ] TypeScript compiles

---

## Implementation

Change `zIndex: 30` to off-screen positioning in `ComparisonPanel.tsx`.

---

## Related Specs

- **SPEC-004** (Slider Keyboard) — same component
- **SPEC-016** (Touch Slider) — same component