# SPEC-011: Responsive Compare Grid

**Priority:** P1 (High)  
**Files:** `frontend/src/screens/inference/ScreenInference.tsx` (line 409), `frontend/src/screens/inference/ScreenInference.css`  
**Dependencies:** None  
**Estimated Effort:** 1 hour

---

## Problem

Fixed grid columns break on narrow windows:
```tsx
gridTemplateColumns: store.mode === "compare" ? "280px 280px 1fr" : "320px 1fr"
```
- Compare mode: 280+280+1fr = min 560px + stage → overflow < 1024px
- Single/Batch: 320px + 1fr → overflow < 768px
- Tauri min window: 1100×700 but user can resize smaller

---

## Goals & Non-Goals

**Goals:**
- No horizontal scroll at 768px width
- No horizontal scroll at 375px width
- Single/Batch mode: settings below stage on mobile
- Compare mode: Model A / Model B / Shared stacked on mobile
- Mode selector wraps on mobile
- All content readable and usable at 375px

**Non-Goals:**
- Mobile-first redesign (Tauri enforces min 1100×700)
- Touch-specific layouts (SPEC-012 handles touch targets)
- New breakpoint system (uses existing 1100px/768px)

---

## Requirements

### 1. CSS Media Queries

Add to `ScreenInference.css`:

```css
/* Tablet and below */
@media (max-width: 1100px) {
  .si-grid {
    grid-template-columns: 1fr !important;
  }
  .si-settings {
    order: 2;
  }
  .si-stage {
    order: 1;
    min-height: 50vh;
  }
}

/* Mobile */
@media (max-width: 768px) {
  .si-mode-selector {
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .si-mode-selector button {
    flex: 1;
    min-width: 0;
    justify-content: center;
    padding: 6px 8px;
    font-size: 11px;
  }
  .si-rail {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--border);
  }
  .si-grid {
    padding: var(--space-2);
    gap: var(--space-2);
  }
}

/* Compare mode specific */
@media (max-width: 1100px) {
  .si-grid[data-mode="compare"] .si-settings {
    /* Stack both model panels vertically */
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
}

@media (max-width: 768px) {
  .si-grid[data-mode="compare"] .si-settings {
    grid-template-columns: 1fr;
  }
}
```

### 2. Dynamic Grid Data Attribute

```tsx
// ScreenInference.tsx line 407:
<div className="si-grid" data-mode={store.mode} style={{...}}>
```

### 3. Settings Rail Responsive

```css
/* In ScreenInference.css */
@media (max-width: 1100px) {
  .si-rail {
    width: 100%;
    max-height: 50vh;
    border-right: none;
    border-bottom: 1px solid var(--border);
  }
}
```

### 4. Stage Minimum Height

Ensure stage has reasonable height when stacked:
```tsx
// In renderStage():
<div className="si-stage" style={{ minHeight: "40vh", minWidth: 0 }}>
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **CSS Grid `auto-fit`/`auto-fill`** | `grid-template-columns: repeat(auto-fit, minmax(300px, 1fr))` | Compare mode needs fixed Model A/Model B columns; `auto-fit` doesn't guarantee 2-column compare layout |
| **Flexbox instead of Grid** | Switch to flexbox with wrapping | Grid provides better control over 2-column compare layout; flexbox wrapping is less predictable |
| **Container Queries** | `@container` queries for components | Browser support incomplete (Safari 16+); media queries sufficient |
| **Chosen: Media queries + data-mode** | Breakpoints at 1100px/768px with `data-mode` | Tauri min-width 1100px makes 1100px breakpoint correct; 768px standard mobile |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Tauri min window 1100px makes 1100px breakpoint dead code | High | Medium | Verify `tauri.conf.json` minWidth; if enforced, 1100px breakpoint only applies to web build |
| `!important` on grid-template-columns | Medium | Low | Inline style from `style={{...}}` has higher specificity; `!important` needed to override |
| Compare mode 2-column at 1100px too narrow | Medium | Medium | Test at 1100px; if too narrow, adjust to 1fr at 1100px |
| `minWidth: 0` on stage causes content overflow | Medium | Medium | Add `minWidth: 0` to allow flex/grid shrinking; test with long filenames |

---

## Acceptance Criteria

- [ ] No horizontal scroll at 768px width
- [ ] No horizontal scroll at 375px width
- [ ] Single mode: settings below stage on mobile
- [ ] Batch mode: queue below stage on mobile
- [ ] Compare mode: Model A / Model B / Shared stacked on mobile
- [ ] Mode selector wraps on mobile
- [ ] All content readable and usable at 375px

---

## Implementation

1. Add `data-mode` to grid container
2. Add media queries to `ScreenInference.css`
3. Adjust `si-stage` min-height

---

## Related Specs

- **SPEC-012** (Touch Targets) — mobile touch targets
- **SPEC-016** (Touch Slider) — mobile slider