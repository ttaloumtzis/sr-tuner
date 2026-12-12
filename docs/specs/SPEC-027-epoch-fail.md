# SPEC-027: Epoch Change Silent Fail

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/ModelPanel.tsx` (lines 177-185)  
**Dependencies:** None  
**Estimated Effort:** 15 minutes

---

## Problem

`handleEpochChange` silently returns if checkpoint not found — no user feedback.

---

## Goals & Non-Goals

**Goals:**
- Console warning when checkpoint not found
- Optional: inline alert shown to user
- No silent failure

**Non-Goals:**
- Add new error state to store
- Add toast notification system
- Modify checkpoint API

---

## Requirements

### Add Error Feedback

```tsx
// ModelPanel.tsx lines 177-185:
const handleEpochChange = (path: string) => {
  const entry = runCheckpoints.find((e) => e.path === path);
  if (!entry || !selInstance || !selRun) {
    console.warn("Epoch change failed: checkpoint not found", { path, selInstance, selRun });
    // Show inline alert
    // Could use toast or set error state
    return;
  }
  store.setVersion(null);
  store.setModelPath(entry.path);
  store.setInstance(selInstance);
  const label = runDisplays.get(selRun)?.label ?? shortRunId(selRun);
  store.setCheckpointContext(selRun, label);
};
```

### Add Inline Alert State (Optional)

```tsx
const [epochError, setEpochError] = useState<string | null>(null);

// In handleEpochChange:
if (!entry) {
  setEpochError("Checkpoint not found");
  setTimeout(() => setEpochError(null), 3000);
  return;
}

// In render:
{epochError && (
  <div className="inline-alert inline-alert-error" style={{ marginTop: "var(--space-2)" }}>
    {epochError}
  </div>
)}
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Toast notification** | Global toast system | No toast system in app; overkill |
| **Store-level error** | `store.setEpochError()` | Overkill for single component |
| **Silent with console only** | Current behavior | User has no visible feedback |
| **Chosen: Console + inline alert** | Warning + optional UI | Visible feedback; minimal code; no new systems |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Console warning not seen by user | High | Low | Inline alert provides visible feedback |
| Error state not cleared | Low | Low | `setTimeout` auto-clear after 3s |
| Multiple rapid errors queue alerts | Low | Medium | Single `epochError` state; latest wins |

---

## Acceptance Criteria

- [ ] Console warning when checkpoint not found
- [ ] Optional: inline alert shown to user
- [ ] No silent failure
- [ ] TypeScript compiles

---

## Implementation

Add console.warn + optional inline alert in `ModelPanel.tsx`.

---

## Related Specs

- **SPEC-021** (ModelPanel Race) — same component