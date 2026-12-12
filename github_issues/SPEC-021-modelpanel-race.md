## Summary
ModelPanel fetches instances on mount, then tries to pre-select `store.instance`. But `store.instance` may be set **after** fetch completes (async), causing stale/empty version dropdown.

## Spec
See: `docs/specs/SPEC-021-modelpanel-race.md`

## Requirements
1. **Restructure Instance Fetch Effect** - fetch instances, then in SAME effect apply stored instance
2. **Add Reactive Effect** - react to `store.instance` changes AFTER initial load
3. **Clear Versions When Instance Cleared** - `setVersions([])` immediately
4. **Show Loading Skeletons** (SPEC-013) - while `instances` empty

## Acceptance Criteria
- [ ] No race: stored instance always loads versions correctly
- [ ] Changing instance clears versions immediately
- [ ] Store instance changes from outside trigger version fetch
- [ ] No console errors/warnings
- [ ] Works with SPEC-001 (Dropdown ARIA)
- [ ] Shows skeletons while loading (SPEC-013)

## Dependencies
- **SPEC-001** (Dropdown ARIA) — dropdown used here
- **SPEC-013** (Dropdown Skeletons) — loading state
- **SPEC-024** (Dual Job Tracking) — store changes from compare mode

## Labels
`spec`, `priority:P0`, `frontend`, `race-condition`, `model-panel`