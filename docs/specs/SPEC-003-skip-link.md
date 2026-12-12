# SPEC-003: Skip Link for Keyboard Navigation

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/ScreenInference.tsx`  
**Dependencies:** None  
**Estimated Effort:** 15 minutes

---

## Problem

No skip link at page top. Keyboard users must tab through entire mode selector + settings rail before reaching main content (comparison stage).

---

## Goals & Non-Goals

**Goals:**
- Tab from browser address bar lands on "Skip to main content" link as first focusable element
- Pressing Enter jumps focus directly to comparison stage (`#main-content`)
- Link invisible until focused (per existing CSS)
- Works in all three modes (single, batch, compare)
- `axe-core` scan: 0 skip link violations

**Non-Goals:**
- Add skip links to other screens (Training, Metrics, Checkpoints) — separate effort
- Custom skip link styling (existing `tokens.css` rules sufficient)
- Multiple skip destinations (single target `#main-content` sufficient)

---

## Requirements

### 1. Add Skip Link as First Child of `si-layout`

```tsx
// In ScreenInference.tsx, inside return (line 377), first child of si-layout:
<div className="si-layout">
  {/* ADD THIS LINE: */}
  <a href="#main-content" className="skip-link">Skip to main content</a>
  
  {/* Existing mode selector... */}
  <div className="si-mode-selector">...</div>
  
  {/* Existing grid... */}
  <div className="si-grid">...</div>
</div>
```

### 2. Add `id="main-content"` to Stage Container

```tsx
// In renderStage(), wrap return in div with id:
const renderStage = () => {
  switch (store.mode) {
    case "single":
      return (
        <div id="main-content" className="si-stage">
          <ComparisonPanel ... />
        </div>
      );
    // ... same for batch and compare
  }
};
```

### 3. Verify CSS Already Exists

`tokens.css` lines 149-166 already define:
```css
.skip-link {
  position: absolute;
  top: -100%;
  left: var(--space-4);
  background: var(--primary);
  color: var(--bg0);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-md);
  font-size: 13px;
  font-weight: 500;
  font-family: var(--font-sans);
  z-index: var(--z-toast-container);
  transition: top var(--motion-fast) var(--ease-out);
}
.skip-link:focus {
  top: var(--space-4);
}
```

No CSS changes needed.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Skip link in `App.tsx`** | Global skip link at app level | Inference screen is only one with complex navigation; other screens (Landing, Training) have simpler layouts |
| **Multiple skip targets** | Separate links for "Skip to settings", "Skip to stage" | Over-engineering; single stage target covers 90% of keyboard navigation pain |
| **JavaScript focus management** | Programmatic focus on mount | Skip link is standard, accessible, and works without JS |
| **Chosen: Inline skip link + existing CSS** | Add `<a href="#main-content">` as first child of `si-layout` | Uses existing `tokens.css` rules; minimal code; standard accessibility pattern |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `tokens.css` skip-link rules missing | High | Blocker | Verify rules exist in `tokens.css` lines 149-166 before implementation |
| `id="main-content"` conflicts with other elements | Low | Medium | Stage container is unique per mode; use unique ID per mode if needed |
| Skip link not first focusable | Medium | High | Ensure it's the *first* child of `si-layout` (before mode selector) |
| CSS `top: -100%` hides link in some browsers | Low | Medium | Test in Firefox, Safari, Chrome; existing CSS used in production |

---

## Acceptance Criteria

- [ ] Tab from browser address bar lands on "Skip to main content" link
- [ ] Pressing Enter jumps focus to comparison stage
- [ ] Link invisible until focused (per CSS)
- [ ] Works in all three modes (single, batch, compare)
- [ ] `axe-core`: 0 skip link violations

---

## Implementation

Two edits in `ScreenInference.tsx`:
1. Add `<a href="#main-content" className="skip-link">Skip to main content</a>` at line 378
2. Add `id="main-content"` to each `si-stage` div in `renderStage()` (lines 330, 343, 355)

---

## Related Specs

- **SPEC-011** (Responsive Grid) — may affect stage structure
- **SPEC-008** (Help Dialog Focus Trap) — separate focus management