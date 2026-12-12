# SPEC-001: Dropdown ARIA + Keyboard Navigation

**Priority:** P0 (Critical)  
**Files:** `frontend/src/components/ui/Dropdown.tsx`  
**Dependencies:** None — **do this first**  
**Estimated Effort:** 2-3 hours

---

## Problem

The custom `Dropdown` component renders via `ReactDOM.createPortal` but lacks:
- ARIA roles/attributes for screen readers
- Keyboard navigation (ArrowUp/Down, Home, End, Enter, Escape)
- Focus management

All 8+ dropdown usages in the app (ModelPanel, SettingsRail, CompareSettingsPanel, CompareModels, etc.) are inaccessible.

---

## Goals & Non-Goals

**Goals:**
- All 8+ dropdown usages pass axe-core WCAG 2.1 AA automated checks
- Full keyboard navigation (ArrowUp/Down, Home, End, Enter, Space, Escape, Tab) works in all dropdowns
- Screen readers (NVDA/VoiceOver) correctly announce combobox state, options, and selection
- Focus management: open → focus first option; close → return focus to trigger

**Non-Goals:**
- Type-ahead filtering (deferred to backlog; not required for WCAG AA)
- Multi-select dropdowns (not used in app)
- Virtualized dropdown for 100+ options (current max ~20 options)

---

## Requirements

### 1. ARIA Attributes on Trigger
```tsx
<div
  ref={triggerRef}
  role="combobox"
  aria-expanded={open}
  aria-haspopup="listbox"
  aria-controls={`dropdown-menu-${instanceId}`}
  className={`dropdown${open ? " dropdown-open" : ""}`}
  onClick={handleOpen}
  ...
>
```

### 2. ARIA Attributes on Menu (Portal)
```tsx
<div
  id={`dropdown-menu-${instanceId}`}
  role="listbox"
  className="dropdown-menu"
  style={menuStyle}
>
```

### 3. ARIA Attributes on Options
```tsx
<div
  key={opt.value}
  role="option"
  aria-selected={active}
  aria-disabled={false}
  onClick={() => select(opt.value)}
  className={active ? "dropdown-option dropdown-option-active" : "dropdown-option"}
  ...
>
  {active && <span className="dropdown-check" aria-hidden="true">✓</span>}
  {opt.label}
</div>
```

### 4. Keyboard Navigation
| Key | Action |
|-----|--------|
| ArrowDown | Move to next option (wrap to first) |
| ArrowUp | Move to previous option (wrap to last) |
| Home | Move to first option |
| End | Move to last option |
| Enter / Space | Select focused option, close menu |
| Escape | Close menu, return focus to trigger |
| Tab | Close menu, move focus naturally |

**Implementation:**
- Add `focusedIndex` state
- `useEffect` syncs `focusedIndex` to DOM via `scrollIntoView`
- `onKeyDown` on trigger handles all keys when open
- `onKeyDown` on menu handles keys when options focused

### 5. Focus Management
- On open: focus first option (or active option)
- On close: return focus to trigger
- On option click: close, return focus to trigger
- Global registry unchanged (single-open behavior preserved)

### 6. Type-ahead (Deferred)
- Buffer keystrokes (200ms window)
- Match option labels case-insensitively
- Jump to first match
- **Deferred to backlog** — not required for WCAG AA compliance

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Native `<select>`** | Use browser native select with custom styling | Cannot style options consistently; no portal support; poor a11y customization |
| **Headless UI / Radix UI** | Use established accessible dropdown library | Adds ~15KB bundle; overkill for simple dropdown; existing portal pattern works |
| **ARIA `activedescendant` pattern** | Use `aria-activedescendant` on trigger + `id` on focused option | More complex implementation; DOM focus pattern works and is simpler |
| **Chosen Approach** | Extend existing `Dropdown.tsx` with DOM focus + ARIA | Minimal bundle impact; leverages existing portal + registry; full control |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Dropdown ARIA breaks 8+ consumers | High | High | Feature flag + canary (ModelPanel first) + contract tests for all 8 usages |
| Portal focus trap incomplete | Medium | High | Implement focus trap in portal (cycle Tab within options); test with NVDA/VoiceOver |
| Type-ahead missing degrades UX | Medium | Medium | Deferred to backlog; not required for WCAG AA |
| Global single-open registry conflict | Low | Medium | Registry unchanged; verify single-open behavior preserved in integration tests |

---

## Acceptance Criteria

- [ ] `npm test` passes (existing tests + new a11y tests)
- [ ] `axe-core` scan: 0 violations on dropdown
- [ ] Screen reader (NVDA/VoiceOver): announces "combobox, collapsed", expands, reads options, announces selection
- [ ] Keyboard: all keys in table work in all dropdowns
- [ ] Mouse: click trigger opens, click option selects, click outside closes
- [ ] Global single-open: opening one closes others
- [ ] TypeScript: no errors
- [ ] Visual: no regression in styling

---

## Implementation Notes

### State Additions
```tsx
const [focusedIndex, setFocusedIndex] = useState(-1);
const optionsRef = useRef<HTMLDivElement[]>([]);
```

### Keyboard Handler (on Trigger)
```tsx
const handleKeyDown = (e: React.KeyboardEvent) => {
  if (!open) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleOpen();
      return;
    }
    return;
  }
  
  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      setFocusedIndex(i => (i + 1) % resolved.length);
      break;
    case "ArrowUp":
      e.preventDefault();
      setFocusedIndex(i => (i - 1 + resolved.length) % resolved.length);
      break;
    case "Home":
      e.preventDefault();
      setFocusedIndex(0);
      break;
    case "End":
      e.preventDefault();
      setFocusedIndex(resolved.length - 1);
      break;
    case "Enter":
    case " ":
      e.preventDefault();
      if (focusedIndex >= 0) select(resolved[focusedIndex].value);
      break;
    case "Escape":
      e.preventDefault();
      setOpen(false);
      break;
    case "Tab":
      setOpen(false);
      break;
  }
};
```

### Scroll Into View
```tsx
useEffect(() => {
  if (open && focusedIndex >= 0 && optionsRef.current[focusedIndex]) {
    optionsRef.current[focusedIndex].scrollIntoView({ block: "nearest" });
  }
}, [focusedIndex, open]);
```

### Option Refs
```tsx
<div
  ref={el => { optionsRef.current[index] = el; }}
  ...
/>
```

---

## Testing

### Unit Tests (Add to `Dropdown.test.tsx`)
- [ ] Renders correct ARIA attributes
- [ ] Keyboard navigation changes `focusedIndex`
- [ ] Enter selects focused option
- [ ] Escape closes menu
- [ ] Type-ahead matches options (if implemented)
- [ ] Focus returns to trigger on close
- [ ] Global close event works

### Integration Tests
- [ ] ModelPanel instance dropdown works
- [ ] SettingsRail tile size dropdown works
- [ ] CompareSettingsPanel all dropdowns work

### Manual
- [ ] NVDA + Firefox
- [ ] VoiceOver + Safari
- [ ] Chrome + axe DevTools

---

## Rollback Plan

If issues arise:
1. Revert `Dropdown.tsx` to previous version
2. No other files modified
3. All dependent components use same props — no breaking changes

---

## Related Specs

- **SPEC-013** (Dropdown Loading Skeletons) — depends on this
- **SPEC-022** (Compare Versions Clear) — uses Dropdown
- **SPEC-007** (NumberInput in CompareSettingsPanel) — separate component