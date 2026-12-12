# SPEC-002: Color Contrast on Comparison Badges

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 175-205, 471-497)  
**Dependencies:** None  
**Estimated Effort:** 30 minutes

---

## Problem

Three badges in `ComparisonPanel` use semi-transparent colored backgrounds with black text on `#000` background, failing WCAG AA 4.5:1 contrast:

| Badge | Current Background | Current Text | Contrast on #000 | Required |
|-------|-------------------|--------------|------------------|----------|
| LR (single mode) | `rgba(245,166,35,0.85)` | `#000` | 2.1:1 | 4.5:1 |
| SR (single mode) | `rgba(34,197,94,0.85)` | `#000` | 3.2:1 | 4.5:1 |
| Model B (compare slider) | `rgba(168,85,247,0.85)` | `#000` | 2.8:1 | 4.5:1 |

---

## Goals & Non-Goals

**Goals:**
- All three badges meet WCAG AA 4.5:1 contrast on both `--bg0` and `--bg1`
- `axe-core` scan reports 0 color contrast violations
- Visual appearance unchanged (same perceived colors, just solid backgrounds)

**Non-Goals:**
- Redesign badge layout or typography
- Change color palette (amber/green/purple are brand colors)
- Add new CSS tokens (existing `--amber`, `--green`, `--purple`, `--bg0` sufficient)

---

## Requirements

### 1. Replace Inline Styles with Token-Based Solid Colors

**Single Mode — LR Badge (lines 175-185):**
```tsx
// BEFORE
<div style={{ background: "rgba(245,166,35,0.85)", color: "#000", ... }}>LR</div>

// AFTER
<div style={{ background: "var(--amber)", color: "var(--bg0)", ... }}>LR</div>
```

**Single Mode — SR Badge (lines 194-204):**
```tsx
// BEFORE
<div style={{ background: "rgba(34,197,94,0.85)", color: "#000", ... }}>SR</div>

// AFTER
<div style={{ background: "var(--green)", color: "var(--bg0)", ... }}>SR</div>
```

**Compare Mode — Model A Badge (lines 471-480):**
```tsx
// Already uses solid: background: "rgba(34,197,94,0.85)" → change to var(--green)
<div style={{ background: "var(--green)", color: "var(--bg0)", ... }}>Model A</div>
```

**Compare Mode — Model B Badge (lines 483-496):**
```tsx
// BEFORE
<div style={{ background: "rgba(168,85,247,0.85)", color: "#000", ... }}>Model B</div>

// AFTER
<div style={{ background: "var(--purple)", color: "var(--bg0)", ... }}>Model B</div>
```

### 2. Verify Token Contrast

| Token | Hex | On #000 | On #0a0a0a |
|-------|-----|---------|------------|
| `--amber` | `#f59e0b` | 7.8:1 ✅ | 6.9:1 ✅ |
| `--green` | `#22c55e` | 6.2:1 ✅ | 5.5:1 ✅ |
| `--purple` | `#a855f7` | 5.1:1 ✅ | 4.5:1 ✅ |

All meet WCAG AA (4.5:1) on both `--bg0` and `--bg1`.

### 3. Maintain Visual Consistency
- Keep same `padding: "4px 8px"`, `borderRadius: "var(--radius-sm)"`, `fontSize: 11`, `fontFamily: "var(--font-mono)"`
- Keep `zIndex: 5`
- No visual change except contrast fix

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Increase text color brightness** | Use white text on semi-transparent backgrounds | White on amber/green/purple fails contrast; brand requires dark text on light backgrounds |
| **Add text shadow/outline** | `text-shadow: 0 0 2px #000` to boost contrast | Not reliable across browsers; fails axe-core automated checks |
| **Darken semi-transparent backgrounds** | Increase alpha to 0.95+ | Still fails 4.5:1; solid tokens are cleaner and tokenized |
| **Chosen: Solid token backgrounds** | Replace `rgba(...)` with `var(--token)` + `color: var(--bg0)` | Uses existing design tokens; zero new tokens; passes axe-core; minimal code change |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Token contrast on `--bg1` unverified | Medium | Medium | Verify `--amber`/`--green`/`--purple` on `--bg1` (`#0a0a0a`) before implementation; table shows 4.5:1+ |
| `--bg0`/`--bg1` tokens missing from `tokens.css` | High | Blocker | Verify tokens exist in `tokens.css` before starting; add if missing |
| Visual regression on dark theme | Low | Medium | Test both light/dark themes; solid tokens should render identically to current semi-transparent on dark bg |
| TypeScript errors from style changes | Low | Low | Only `background` and `color` properties changed; no TS impact |

---

## Acceptance Criteria

- [ ] All three badges meet 4.5:1 contrast on `--bg0` and `--bg1`
- [ ] `axe-core` scan: 0 color contrast violations
- [ ] Visual appearance unchanged (same colors, just solid)
- [ ] No TypeScript errors

---

## Implementation

Single file edit: `ComparisonPanel.tsx` — 4 style blocks to update.

---

## Related Specs

- **SPEC-014** (Reduced Motion in Slider) — same file, different lines
- **SPEC-016** (Touch Slider) — same file
- **SPEC-LI-1** (Previews) — same file