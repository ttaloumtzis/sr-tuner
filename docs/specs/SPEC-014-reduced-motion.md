# SPEC-014: Reduced Motion in Slider

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/ComparisonPanel.tsx` (line 216)  
**Dependencies:** None  
**Estimated Effort:** 10 minutes

---

## Problem

Slider handle uses inline transition that bypasses global `prefers-reduced-motion`:
```tsx
transition: "transform 0.1s ease-out"
```

---

## Goals & Non-Goals

**Goals:**
- Slider handle animation respects `prefers-reduced-motion`
- No inline duration values
- Uses `--motion-fast` (120ms) token
- TypeScript compiles

**Non-Goals:**
- Add new motion tokens (existing `--motion-fast`, `--ease-out` sufficient)
- Modify `tokens.css` reduced-motion rule
- Add new animation types

---

## Requirements

### Use CSS Token

```tsx
// BEFORE:
<div
  className="si-handle"
  style={{
    // ...
    transition: "transform 0.1s ease-out",
  }}
/>

// AFTER:
<div
  className="si-handle"
  style={{
    // ...
    transition: "transform var(--motion-fast) var(--ease-out)",
  }}
/>
```

Same for knob (line 224-243).

Global `tokens.css` already has:
```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
  }
}
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **CSS class instead of inline style** | `.si-handle { transition: ... }` in CSS | Inline style overrides CSS; would need `!important` or refactor |
| **Inline `transition: "none"` for reduced motion** | Check `prefers-reduced-motion` in JS | More complex; CSS media query handles globally |
| **`prefers-reduced-motion` in JS** | `window.matchMedia` listener | Over-engineering; CSS media query is declarative |
| **Chosen: CSS token in inline style** | `var(--motion-fast) var(--ease-out)` | Uses existing tokens; CSS media query handles reduced-motion; minimal change |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `--motion-fast` token missing from tokens.css | High | Blocker | Verify `--motion-fast: 120ms` and `--ease-out: cubic-bezier(0.4, 0, 0.2, 1)` exist in `tokens.css` |
| Inline style overrides CSS media query | Low | Medium | CSS media query uses `!important` on `transition-duration`; token value used when not reduced |
| Knob and handle both need update | Low | Low | Both updated in same PR; same token |

---

## Acceptance Criteria

- [ ] Slider handle animation respects `prefers-reduced-motion`
- [ ] No inline duration values
- [ ] Uses `--motion-fast` (120ms) token
- [ ] TypeScript compiles

---

## Implementation

Two style blocks in `ComparisonPanel.tsx` (handle + knob).

---

## Related Specs

- **SPEC-004** (Slider Keyboard) — same component
- **SPEC-016** (Touch Slider) — same component