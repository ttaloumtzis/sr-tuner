# SPEC-007: Raw `<input>` → NumberInput in CompareSettingsPanel

**Priority:** P1 (High)  
**Files:** `frontend/src/screens/inference/CompareSettingsPanel.tsx` (lines 180-197)  
**Dependencies:** None  
**Estimated Effort:** 15 minutes

---

## Problem

Tile Overlap field uses raw `<input type="number">` with inline styles instead of `NumberInput` component:
- Inconsistent styling
- Missing validation
- No theme integration
- No `compact` prop support

---

## Goals & Non-Goals

**Goals:**
- Tile Overlap uses `NumberInput` component
- Styling matches other fields (Format, Tile Size, Device dropdowns)
- Validation works (clamp to min/max via SPEC-020)
- `compact` prop applied
- Title tooltip shows

**Non-Goals:**
- Add new validation logic (SPEC-020 handles blur validation)
- Change `NumberInput` component (existing props sufficient)
- Modify shared config structure

---

## Requirements

### Replace with NumberInput

```tsx
// BEFORE (lines 180-197):
<Field label="Tile Overlap" hint="px">
  <input
    type="number"
    value={sharedConfig.overlap}
    min={0}
    max={sharedConfig.tileSize > 0 ? sharedConfig.tileSize - 1 : 512}
    onChange={(e) => onSharedChange("overlap", Number(e.target.value))}
    style={{
      width: "100%",
      padding: "6px 10px",
      fontSize: 12,
      fontFamily: "var(--font-mono)",
      background: "var(--bg3)",
      border: "1px solid var(--border)",
      borderRadius: "var(--radius-sm)",
      color: "var(--text)",
    }}
    title="Overlap must be less than tile size"
  />
</Field>

// AFTER:
<Field label="Tile Overlap" hint="px">
  <NumberInput
    value={sharedConfig.overlap}
    min={0}
    max={sharedConfig.tileSize > 0 ? sharedConfig.tileSize - 1 : 512}
    onChange={(v) => onSharedChange("overlap", v)}
    title="Overlap must be less than tile size"
    compact
  />
</Field>
```

### NumberInput Props Supported
- `value`, `onChange`, `min`, `max`, `step`, `title`, `compact`, `disabled`

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Keep raw input with theme styles** | Copy inline styles to CSS class | Duplicates `NumberInput` logic; misses validation/blur handling |
| **Extend raw input with custom validation** | Add `onBlur` clamp to raw input | Re-implements `NumberInput`; inconsistent with other fields |
| **Use `<input type="number">` native validation** | Rely on browser `min`/`max` | No blur clamp; no theme integration; inconsistent UX |
| **Chosen: Replace with NumberInput** | Use existing `NumberInput` component | Consistent styling; validation via SPEC-020; theme integration; `compact` support |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `NumberInput` max validation differs | Low | Medium | `NumberInput` clamps on blur (SPEC-020); same max logic |
| `compact` prop not supported | Low | Low | `NumberInput` has `compact` prop; verify in component |
| `onChange` signature differs | Low | Medium | `NumberInput` takes `(value: number) => void`; update call site |
| Inline styles removed break layout | Low | Low | `NumberInput` uses same width/padding defaults |

---

## Acceptance Criteria

- [ ] Tile Overlap uses `NumberInput` component
- [ ] Styling matches other fields (Format, Tile Size, Device dropdowns)
- [ ] Validation works (clamp to min/max)
- [ ] `compact` prop applied
- [ ] Title tooltip shows
- [ ] TypeScript compiles

---

## Implementation

Single component replacement in `CompareSettingsPanel.tsx`.

---

## Related Specs

- **SPEC-020** (NumberInput Blur Validation) — same component
- **SPEC-023** (Overlap Feedback) — same field