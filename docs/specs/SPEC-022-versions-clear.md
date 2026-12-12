# SPEC-022: Compare Versions Stale on Clear

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/CompareSettingsPanel.tsx` (lines 102-116)  
**Dependencies:** None  
**Estimated Effort:** 15 minutes

---

## Problem

When Model A/B instance is cleared, versions array not cleared — stale versions shown.

---

## Goals & Non-Goals

**Goals:**
- Clearing instance clears version dropdown
- No stale versions visible

**Non-Goals:**
- Add new store actions
- Modify version fetch API

---

## Requirements

### Clear Versions When Instance Cleared

```tsx
// CompareSettingsPanel.tsx lines 102-116:
useEffect(() => {
  if (!modelA.instance) {
    setVersionsA([]);  // ADD THIS
    return;
  }
  // ... fetch versions
}, [modelA.instance]);

useEffect(() => {
  if (!modelB.instance) {
    setVersionsB([]);  // ADD THIS
    return;
  }
  // ... fetch versions
}, [modelB.instance]);
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Single effect for both models** | Combine A/B in one effect | Separate effects = clearer; independent deps |
| **Clear in handleInstanceChange** | Clear in handler instead of effect | Effect handles all instance changes (including external) |
| **Chosen: effect with early return** | Check `!instance` first, clear, return | Minimal change; follows React patterns |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Version fetch triggers before clear | Low | Low | `return` after clear prevents fetch |
| Instance cleared programmatically (not user) | Low | Low | Effect watches `modelA.instance` — catches all changes |

---

## Acceptance Criteria

- [ ] Clearing instance clears version dropdown
- [ ] No stale versions visible
- [ ] TypeScript compiles

---

## Implementation

Two lines added in `CompareSettingsPanel.tsx`:
- `setVersionsA([]);` when `!modelA.instance`
- `setVersionsB([]);` when `!modelB.instance`

---

## Related Specs

- **SPEC-001** (Dropdown ARIA) — dropdown used here
- **SPEC-013** (Dropdown Skeletons) — same dropdowns