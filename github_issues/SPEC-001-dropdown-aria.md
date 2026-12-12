## Summary
Add ARIA roles/attributes and keyboard navigation to the custom `Dropdown` component.

## Spec
See: `docs/specs/SPEC-001-dropdown-aria.md`

## Requirements
- Add `role="combobox"`, `aria-expanded`, `aria-haspopup="listbox"` to trigger
- Add `role="listbox"` to menu, `role="option"` + `aria-selected` to items
- Implement keyboard: ArrowUp/Down (navigate), Home/End (first/last), Enter/Space (select), Escape (close), Tab (close + move focus)
- Maintain global single-open registry (already exists)
- Test with screen reader (NVDA/VoiceOver)

## Acceptance Criteria
- All dropdowns in app (ModelPanel, SettingsRail, CompareSettingsPanel, CompareModels) pass axe-core automated checks
- Screen reader announces "combobox, collapsed", expands, reads options, announces selection
- Keyboard: all keys work in all dropdowns
- Mouse: click trigger opens, click option selects, click outside closes
- Global single-open: opening one closes others
- TypeScript: no errors
- Visual: no regression in styling

## Critical Path
This is the **#1 blocker** - SPEC-007, SPEC-013, SPEC-021, SPEC-022 all depend on this.

## Implementation Notes
- File: `frontend/src/components/ui/Dropdown.tsx`
- Add `focusedIndex` state + `optionsRef`
- Keyboard handler on trigger + menu
- Focus management with `scrollIntoView`
- Global registry unchanged

## Labels
`spec`, `priority:P0`, `frontend`, `accessibility`