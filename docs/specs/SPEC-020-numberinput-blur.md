# SPEC-020: NumberInput Blur Validation

**Priority:** P2 (Medium)  
**Files:** `frontend/src/components/ui/NumberInput.tsx`  
**Dependencies:** SPEC-007 (NumberInput in CompareSettingsPanel)  
**Estimated Effort:** 30 minutes

---

## Problem

`NumberInput` clamps on `onChange` but allows typing out-of-range values that persist until next change. No blur validation.

---

## Goals & Non-Goals

**Goals:**
- Typing "9999" then blur clamps to max
- Typing empty then blur sets to min (or 0)
- `onChange` called with clamped value
- `onBlur` callback still fires

**Non-Goals:**
- Add inline error display (parent `Field` handles)
- Add new validation states
- Change `NumberInput` API significantly

---

## Requirements

### Add Blur Handler

```tsx
// NumberInput.tsx
interface NumberInputProps {
  // ... existing
  onBlur?: () => void;
}

export function NumberInput({..., onBlur}: NumberInputProps) {
  const handleBlur = useCallback(() => {
    // Clamp on blur
    const numValue = typeof value === "string" ? Number(value) : value;
    if (Number.isFinite(numValue)) {
      let clamped = numValue;
      if (min !== undefined) clamped = Math.max(min, clamped);
      if (max !== undefined) clamped = Math.min(max, clamped);
      if (clamped !== numValue) {
        onChange(clamped, String(clamped));
      }
    } else if (min !== undefined) {
      // Empty/NaN → set to min
      onChange(min, String(min));
    }
    onBlur?.();
  }, [value, min, max, onChange, onBlur]);
  
  return (
    <input
      // ... existing
      onBlur={handleBlur}
    />
  );
}
```

### Visual Feedback (Optional)

Brief inline error if was out of range:
```tsx
// Could add temporary error state, but NumberInput is simple component
// Leave to parent (Field) to show error
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Clamp on every keystroke** | Clamp in `onChange` immediately | Prevents typing intermediate values (e.g., typing "100" from "10"); UX nightmare |
| **HTML5 `min`/`max` attributes** | Native `<input min="0" max="100">` | Browser behavior inconsistent; no clamp on blur; no custom UI |
| **Validation library** | Use Zod/Yup/React Hook Form | Overkill; `NumberInput` is simple component |
| **Chosen: Blur-only clamp** | Clamp only on blur | Allows free typing; validates on commit; standard UX pattern |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `onChange` called twice (change + blur) | Medium | Medium | Check `clamped !== numValue` before calling; parent handles duplicate |
| `onBlur` called after unmount | Low | Medium | Component unmount cleans up; `onBlur?.()` safe |
| Parent `onChange` expects string/number | Low | Low | Call with `(clamped, String(clamped))` as existing pattern |

---

## Acceptance Criteria

- [ ] Typing "9999" then blur clamps to max
- [ ] Typing empty then blur sets to min (or 0)
- [ ] `onChange` called with clamped value
- [ ] `onBlur` callback still fires
- [ ] TypeScript compiles

---

## Implementation

Add `handleBlur` in `NumberInput.tsx`, attach to input `onBlur`.

---

## Related Specs

- **SPEC-007** (NumberInput in CompareSettingsPanel) — uses this
- **SPEC-023** (Overlap Feedback) — same field