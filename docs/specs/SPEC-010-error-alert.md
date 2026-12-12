# SPEC-010: Error Banner `role="alert"`

**Priority:** P1 (High)  
**Files:** `frontend/src/screens/inference/ScreenInference.tsx` (lines 424-433)  
**Dependencies:** None  
**Estimated Effort:** 10 minutes

---

## Problem

Error banner appears on inference failure but has no ARIA live region — screen readers don't announce it.

---

## Goals & Non-Goals

**Goals:**
- Screen reader announces error immediately on appearance
- Dismiss button still works
- No visual change

**Non-Goals:**
- Use `role="alertdialog"` (overkill for toast-style banner)
- Add focus trap (banner is non-modal)
- Change error styling

---

## Requirements

### Add `role="alert"`

```tsx
// ScreenInference.tsx lines 424-433:
{store.status === "error" && store.errorMsg && (
  <div 
    className="si-error-bar"
    role="alert"  // ADD THIS
  >
    <span className="si-error-icon">
      <IconAlert size={14} color="var(--red)" />
    </span>
    <span className="si-error-msg">{store.errorMsg}</span>
    <Btn small color="var(--red)" onClick={() => store.resetRun()}>
      Dismiss
    </Btn>
  </div>
)}
```

Alternative: `aria-live="assertive"` (same effect).

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **`role="alertdialog"`** | Modal alert with focus trap | Error banner is non-modal toast; `alertdialog` requires focus trap + modal behavior |
| **`aria-live="assertive"`** | Assertive live region without role | Equivalent to `role="alert"`; `role="alert"` is more semantic |
| **Toast library** | Use react-hot-toast or similar | Adds dependency; native ARIA sufficient |
| **Chosen: `role="alert"`** | Native ARIA live region | Semantic; zero code; announced immediately; dismissible via button |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Announces on every render if error persists | Low | Medium | Error banner only renders when `store.status === "error"`; status resets on new run |
| `role="alert"` interrupts user mid-task | Low | Low | Banner appears at top of stage; user expects error feedback |
| Screen reader announces twice (alert + content) | Low | Low | Standard ARIA pattern; test with NVDA/VoiceOver |

---

## Acceptance Criteria

- [ ] Screen reader announces error immediately on appearance
- [ ] Dismiss button still works
- [ ] No visual change
- [ ] TypeScript compiles

---

## Implementation

Single attribute addition in `ScreenInference.tsx` line 425.

---

## Related Specs

- **SPEC-008** (Focus Trap) — similar ARIA
- **SPEC-009** (Collapsible ARIA) — similar pattern