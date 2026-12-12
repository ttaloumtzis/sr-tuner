# SPEC-008: Help Dialog Focus Trap

**Priority:** P1 (High)  
**Files:** `frontend/src/screens/inference/ScreenInference.tsx` (lines 437-451)  
**Dependencies:** None  
**Estimated Effort:** 30 minutes

---

## Problem

Keyboard shortcuts help dialog opens but:
- No focus trap (Tab cycles behind overlay)
- No initial focus on Close button
- Escape doesn't close (only `?` toggles)

---

## Goals & Non-Goals

**Goals:**
- Dialog opens → Close button focused (autoFocus)
- Tab/Shift+Tab cycles within dialog only (focus trap)
- Escape closes dialog
- Click overlay closes dialog (already works)
- Focus returns to trigger (`?` key) on close
- No focus escape to background

**Non-Goals:**
- Make focus trap a reusable library (hook is fine for now)
- Animate focus transitions (not needed)
- Support nested modals (not used in app)

---

## Requirements

### 1. Add Focus Trap Hook

```tsx
// In ScreenInference.tsx or new hook
function useFocusTrap(enabled: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!enabled || !containerRef.current) return;
    
    const container = containerRef.current;
    const focusable = container.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    
    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    
    container.addEventListener('keydown', handleTab);
    first?.focus(); // Initial focus
    
    return () => container.removeEventListener('keydown', handleTab);
  }, [enabled]);
  
  return containerRef;
}
```

### 2. Apply to Help Dialog

```tsx
const dialogRef = useFocusTrap(showShortcutsHelp);

// In render:
{showShortcutsHelp && (
  <div ... onClick={...}>
    <div
      ref={dialogRef}
      style={{ ... }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* ... existing content ... */}
      <div style={{ marginTop: "var(--space-4)", textAlign: "right" }}>
        <Btn small onClick={() => setShowShortcutsHelp(false)} autoFocus>
          Close
        </Btn>
      </div>
    </div>
  </div>
)}
```

### 3. Escape Key Handling

```tsx
// In handleKeyDown (SPEC-018):
if (e.key === 'Escape' && showShortcutsHelp) {
  e.preventDefault();
  setShowShortcutsHelp(false);
  return;
}
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Focus-trap-react library** | Use `focus-trap-react` npm package | Adds ~3KB dependency; hook is 30 lines |
| **React Aria Modal** | Use `@react-aria/dialog` | Adds ~10KB; overkill for single dialog |
| **Portal + focus-trap** | Render dialog in portal with focus-trap | Over-engineering; dialog is inline in layout |
| **Chosen: Custom hook** | `useFocusTrap` hook in component | Zero dependencies; reusable; 30 lines; testable |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Focus trap conflicts with SPEC-018 Escape handling | Medium | High | SPEC-018 handles Escape globally; dialog Escape closes dialog first (preventDefault) |
| Focus not restored to trigger on close | Medium | Medium | Store trigger ref before opening; `triggerRef.current?.focus()` on close |
| Tab order includes overlay behind dialog | Low | High | Focusable query excludes elements outside `containerRef` |
| `autoFocus` on Close button conflicts with hook | Low | Low | Hook focuses first focusable; `autoFocus` on Close is fine |

---

## Acceptance Criteria

- [ ] Dialog opens → Close button focused
- [ ] Tab cycles within dialog only
- [ ] Shift+Tab cycles reverse
- [ ] Escape closes dialog
- [ ] Click overlay closes dialog
- [ ] Focus returns to trigger on close
- [ ] No focus escape to background

---

## Implementation

1. Add `useFocusTrap` hook (in component or `hooks/`)
2. Apply to help dialog
3. Add Escape handling in `handleKeyDown`

---

## Related Specs

- **SPEC-018** (Keyboard Guards) — Escape handling
- **SPEC-003** (Skip Link) — focus management