# SPEC-009: CollapsibleSection ARIA

**Priority:** P1 (High)  
**Files:** `frontend/src/components/ui/CollapsibleSection.tsx`  
**Dependencies:** None  
**Estimated Effort:** 15 minutes

---

## Problem

`CollapsibleSection` uses `<button>` correctly but lacks:
- `aria-expanded` to announce state
- `aria-controls` linking to body
- Unique ID for body

---

## Goals & Non-Goals

**Goals:**
- Screen reader announces "expanded"/"collapsed" on toggle
- `aria-controls` links to body ID
- Unique ID per instance (no duplicates)
- No visual change

**Non-Goals:**
- Add animated transitions (CSS handles)
- Change heading hierarchy (title is button, not heading)
- Add keyboard shortcuts (click only)

---

## Requirements

### 1. Add ARIA Attributes

```tsx
// CollapsibleSection.tsx
import { useId } from "react";

export function CollapsibleSection({...}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId(); // Generates unique ID like ":r1:"
  
  return (
    <div className="collapsible" style={style}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`collapsible-header${open ? " collapsible-header-open" : ""}`}
        aria-expanded={open}
        aria-controls={bodyId}
      >
        {/* ... existing content ... */}
      </button>
      {open && (
        <div id={bodyId} className="collapsible-body" style={contentStyle}>
          {children}
        </div>
      )}
    </div>
  );
}
```

### 2. Verify Heading Hierarchy

If `CollapsibleSection` used inside a section with heading, ensure:
- Section title is proper heading level (h2/h3)
- Collapsible title is not a heading (it's a button)

Current: `.collapsible-title` uses `font-size: 11px`, `text-transform: uppercase` — correct, not a heading.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Manual ID generation** | `const bodyId = `collapsible-${Math.random()}` | `useId()` is React 18 standard; stable across SSR/hydration |
| **`aria-labelledby` instead of `aria-controls`** | Link button to body via `aria-labelledby` | `aria-controls` is correct for disclosure widget pattern |
| **No ID, use `aria-expanded` only** | Announce state but no programmatic link | `aria-controls` enables direct navigation in screen readers |
| **Chosen: `useId()` + `aria-controls`** | Standard React 18 pattern | Zero collision risk; stable IDs; correct semantics |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `useId()` not available (React <18) | None | N/A | Project uses React 18 (verified in package.json) |
| Duplicate IDs across instances | Low | Medium | `useId()` generates unique stable IDs per instance |
| Screen reader doesn't announce | Low | Medium | Test with NVDA/VoiceOver; `aria-expanded` + `aria-controls` is standard disclosure pattern |
| CSS `display: none` hides body from AT | Low | Medium | Body only rendered when `open` true; `aria-expanded` reflects state |

---

## Acceptance Criteria

- [ ] Screen reader announces "expanded"/"collapsed" on toggle
- [ ] `aria-controls` links to body ID
- [ ] Unique ID per instance (no duplicates)
- [ ] No visual change
- [ ] TypeScript compiles

---

## Implementation

3 changes in `CollapsibleSection.tsx`:
1. Import `useId`
2. Add `aria-expanded`, `aria-controls` to button
3. Add `id` to body div

---

## Related Specs

- **SPEC-010** (Error Banner Alert) — similar ARIA
- **SPEC-001** (Dropdown ARIA) — similar pattern