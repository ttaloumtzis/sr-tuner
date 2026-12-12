# SPEC-006: View Mode Tabs Broken in Single Mode

**Priority:** P1 (High)  
**Files:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 115-135)  
**Dependencies:** None  
**Estimated Effort:** 15 minutes

---

## Problem

Single mode renders view mode tabs (Side/Slider/Diff) but they're hardcoded `disabled` with empty `onClick`:
```tsx
<button ... onClick={() => {}} disabled>
```

Single mode only supports slider view — tabs are confusing and non-functional.

---

## Goals & Non-Goals

**Goals:**
- Single mode: no view mode tabs visible (slider is the only view)
- Compare mode: tabs work normally (Side/Slider/Diff)
- No disabled buttons with empty handlers in UI
- No TypeScript errors

**Non-Goals:**
- Add tooltip explaining why tabs hidden (not needed if tabs removed)
- Add "Single mode: slider only" label (removal is clearer)
- Preserve empty disabled buttons for layout stability (they serve no purpose)

---

## Requirements

### Option A: Hide Tabs in Single Mode (Mandated)

```tsx
// ComparisonPanel.tsx single mode block:
if (mode === "single") {
  return (
    <div ...>
      {/* NO view mode tabs — single mode is slider only */}
      {/* Base layer — SR Preview */}
      // ...
    </div>
  );
}
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Option B: Disabled with tooltip** | Show tabs disabled with "Single mode: slider only" tooltip | Confusing UX; disabled controls imply "will be enabled later"; slider is the *only* view, not a choice |
| **Keep disabled tabs** | Leave as-is with empty `onClick` | Violates accessibility (focusable but non-functional); confusing UX |
| **Chosen: Remove entirely** | Single mode returns JSX without view mode tabs | Single mode only supports slider; tabs are misleading affordance |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Compare mode layout shifts | Low | Medium | Verify compare mode tabs still render in same position |
| Single mode layout breaks | Low | Low | Single mode return JSX without tabs block; no other dependencies |
| TypeScript errors from removed props | Low | Low | No props passed to tabs; pure JSX removal |

---

## Acceptance Criteria

- [ ] Single mode: no view mode tabs visible
- [ ] Compare mode: tabs work (Side/Slider/Diff)
- [ ] No disabled buttons with empty handlers
- [ ] TypeScript compiles

---

## Implementation

Delete lines 102-137 (view mode tabs block) from single mode return in `ComparisonPanel.tsx`.

---

## Related Specs

- **SPEC-002** (Badge Contrast) — same file
- **SPEC-004** (Slider Keyboard) — same file
- **SPEC-LI-1** (Previews) — same file