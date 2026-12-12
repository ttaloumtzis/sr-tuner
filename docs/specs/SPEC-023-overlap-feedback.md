# SPEC-023: Overlap Reactive Feedback

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/SettingsRail.tsx` (lines 118, 263)  
**Dependencies:** SPEC-020 (NumberInput Blur) — same field  
**Estimated Effort:** 30 minutes

---

## Problem

When `tileSize` changes, `overlap` max changes but no feedback. Overlap value may become invalid silently.

---

## Goals & Non-Goals

**Goals:**
- Tile Size = 0 → Overlap disabled, shows "Set tile size first"
- Tile Size > 0 → Overlap enabled, max = tileSize - 1
- Changing tile size updates overlap max immediately
- No invalid overlap values possible

**Non-Goals:**
- Auto-adjust overlap value (surprising UX)
- Toast/notification on auto-adjust
- Add new validation logic

---

## Requirements

### Mandated Option: Disable Overlap When No Tiling

```tsx
// In render:
<Field label="Tile Overlap" hint="px">
  <NumberInput
    value={store.overlap}
    min={0}
    max={store.tileSize > 0 ? store.tileSize - 1 : 512}
    disabled={store.tileSize === 0}
    onChange={store.setOverlap}
    title={store.tileSize === 0 ? "Set tile size first" : "Overlap must be less than tile size"}
  />
</Field>
```

Also update `NumberInput` to respect `disabled` prop (already supported).

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Auto-clamp with notification** | `useEffect` clamps overlap + shows toast | Surprising UX; user didn't ask for change; toast is noise |
| **Auto-clamp without notification** | Silent clamp | User confused why value changed |
| **Validation error on invalid** | Show error when overlap >= tileSize | Negative feedback; disabling is proactive prevention |
| **Chosen: Disable when tileSize=0** | Disabled field = clear intent | Proactive; self-documenting; no surprise changes |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| User confused why overlap disabled | Low | Low | Tooltip explains "Set tile size first" |
| Tile size 0 is valid (no tiling) | None | N/A | Tile size 0 = no tiling; overlap meaningless |
| NumberInput doesn't respect disabled | Low | Low | `NumberInput` already has `disabled` prop |

---

## Acceptance Criteria

- [ ] Tile Size = 0 → Overlap disabled, shows "Set tile size first"
- [ ] Tile Size > 0 → Overlap enabled, max = tileSize - 1
- [ ] Changing tile size updates overlap max immediately
- [ ] No invalid overlap values possible
- [ ] TypeScript compiles

---

## Implementation

Modify Overlap field in SettingsRail (both single and batch mode sections).

---

## Related Specs

- **SPEC-007** (NumberInput) — uses NumberInput
- **SPEC-020** (NumberInput Blur) — validation