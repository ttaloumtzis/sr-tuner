# SPEC-018: Keyboard Shortcut Guards

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/ScreenInference.tsx` (lines 218-267)  
**Dependencies:** None  
**Estimated Effort:** 30 minutes

---

## Problem

Global `keydown` listener catches shortcuts (`Ctrl+O`, `Ctrl+Enter`, `?`, etc.) **even when user is typing in inputs, textareas, dropdowns, or contenteditable elements**.

---

## Goals & Non-Goals

**Goals:**
- Can type `o`, `O`, `?`, `Enter` in text inputs without triggering shortcuts
- Can type in dropdown search/type-ahead (SPEC-001)
- `Escape` always closes modals/dropdowns from inputs
- `?` still toggles help from inputs (with preventDefault)
- Shortcuts work normally when not in input

**Non-Goals:**
- Add new shortcuts
- Modify ComparisonPanel slider keyboard (separate listener)
- Add new input types

---

## Requirements

### 1. Add Input Target Guard

```tsx
// At top of handleKeyDown or as helper
function isInputTarget(target: EventTarget | null): boolean {
  if (!target) return false;
  const el = target as HTMLElement;
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable ||
    el.closest('.dropdown') !== null || // Dropdown trigger/menu
    el.closest('[role="combobox"]') !== null
  );
}
```

### 2. Wrap All Shortcut Handlers

```tsx
const handleKeyDown = (e: KeyboardEvent) => {
  // Guard: don't intercept shortcuts when typing
  if (isInputTarget(e.target)) {
    // Exception: Escape always closes modals/dropdowns
    if (e.key === 'Escape') {
      // Let modal/dropdown handlers catch it
      return;
    }
    // Exception: ? shows help even in inputs (but prevent default)
    if (e.key === '?') {
      e.preventDefault();
      setShowShortcutsHelp(prev => !prev);
    }
    return;
  }
  
  // ... existing shortcut logic
};
```

### 3. Specific Shortcuts to Guard

| Shortcut | Current Behavior | Fixed Behavior |
|----------|------------------|----------------|
| `Ctrl/Cmd + O` | Opens file dialog | Ignored in inputs |
| `Ctrl/Cmd + Shift + O` | Opens output folder | Ignored in inputs |
| `Ctrl/Cmd + Enter` | Runs inference | Ignored in inputs |
| `Ctrl/Cmd + Shift + C` | Switch to Compare | Ignored in inputs |
| `?` / `Shift+?` | Shows help | **Works in inputs** (with preventDefault) |
| `Escape` | Cancels job / closes help | **Always works** |
| Arrow keys (slider) | Moves slider | Handled by ComparisonPanel (separate listener) |

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Global `data-no-shortcuts` attribute** | Opt-out via attribute on inputs | More invasive; `isInputTarget` covers all cases |
| **Focus trap library** | Use focus-trap-react | Overkill; simple guard is sufficient |
| **Event delegation on document** | Capture at document level | Current listener is on window; same level |
| **Chosen: `isInputTarget` helper** | Checks tagName, contentEditable, dropdown | Minimal code; covers all input types; dropdown detection via class/role |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Dropdown type-ahead not detected | Medium | High | Add `.dropdown` class to trigger; check `closest('.dropdown')` and `[role="combobox"]` |
| Shadow DOM inputs not detected | Low | Medium | `closest('[role="combobox"]')` catches custom elements |
| Modal dialogs not detected | Low | Medium | Add `[role="dialog"]` check if needed; Escape handled separately |
| Escape doesn't close modal from input | Medium | High | Exception for Escape: always allow, let modal handlers catch it |

---

## Acceptance Criteria

- [ ] Can type `o`, `O`, `?`, `Enter` in text inputs without triggering shortcuts
- [ ] Can type in dropdown search/type-ahead (SPEC-001)
- [ ] `Escape` still closes modals/dropdowns from inputs
- [ ] `?` still toggles help from inputs
- [ ] Shortcuts work normally when not in input
- [ ] No console errors

---

## Implementation

Single function + wrapper in `ScreenInference.tsx` `handleKeyDown`.

---

## Related Specs

- **SPEC-001** (Dropdown ARIA) — dropdown adds `.dropdown` class for detection
- **SPEC-008** (Help Dialog Focus Trap) — Escape handling
- **SPEC-004/016** (Slider) — separate listener, unaffected