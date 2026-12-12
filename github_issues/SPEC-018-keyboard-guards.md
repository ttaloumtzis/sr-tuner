## Summary
Global keydown listener catches shortcuts even when user is typing in inputs, textareas, dropdowns, or contenteditable elements.

## Spec
See: `docs/specs/SPEC-018-keyboard-guards.md`

## Requirements
1. **Add `isInputTarget` Helper**:
   ```tsx
   function isInputTarget(target: EventTarget | null): boolean {
     if (!target) return false;
     const el = target as HTMLElement;
     return (
       el.tagName === 'INPUT' ||
       el.tagName === 'TEXTAREA' ||
       el.tagName === 'SELECT' ||
       el.isContentEditable ||
       el.closest('.dropdown') !== null ||
       el.closest('[role="combobox"]') !== null
     );
   }
   ```

2. **Wrap All Shortcut Handlers**:
   ```tsx
   const handleKeyDown = (e: KeyboardEvent) => {
     if (isInputTarget(e.target)) {
       if (e.key === 'Escape') return; // Always allow Escape
       if (e.key === '?') { e.preventDefault(); setShowShortcutsHelp(prev => !prev); }
       return;
     }
     // ... existing shortcut logic
   };
   ```

3. **Shortcuts to Guard**:
   | Shortcut | Fixed Behavior |
   |----------|----------------|
   | `Ctrl/Cmd + O` | Ignored in inputs |
   | `Ctrl/Cmd + Shift + O` | Ignored in inputs |
   | `Ctrl/Cmd + Enter` | Ignored in inputs |
   | `?` / `Shift+?` | **Works in inputs** (with preventDefault) |
   | `Escape` | **Always works** |
   | Arrow keys (slider) | Handled by ComparisonPanel (separate listener) |

## Acceptance Criteria
- [ ] Can type `o`, `O`, `?`, `Enter` in text inputs without triggering shortcuts
- [ ] Can type in dropdown search/type-ahead (SPEC-001)
- [ ] `Escape` still closes modals/dropdowns from inputs
- [ ] `?` still toggles help from inputs
- [ ] Shortcuts work normally when not in input

## Labels
`spec`, `priority:P0`, `frontend`, `keyboard`, `accessibility`