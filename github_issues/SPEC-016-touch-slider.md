## Summary
Comparison slider only supports mouse drag. Touch devices cannot use the slider.

## Spec
See: `docs/specs/SPEC-016-touch-slider.md`

## Requirements
1. **Add Touch Event Handlers** to `ComparisonPanel`:
   - `handleTouchStart` - track initial position + percentage
   - `handleTouchMove` - calculate delta, update splitterPct
   - `handleTouchEnd` - cleanup touch state
   - Reuse `containerRef` and `onSplitterPctChange` from mouse handlers

2. **Attach to Container** in both single and compare slider JSX:
   ```tsx
   <div
     ref={containerRef}
     onMouseDown={startDrag}
     onTouchStart={handleTouchStart}
     onTouchMove={handleTouchMove}
     onTouchEnd={handleTouchEnd}
   >
   ```

3. **CSS Touch Action**:
   ```css
   .si-compare { touch-action: none; }
   ```

4. **Knob Touch Target** (with SPEC-012):
   - Increase hit area to 44×44px (visual stays 32×32)
   - Inner 32×32 visual element

## Acceptance Criteria
- [ ] iOS Safari: drag slider with finger
- [ ] Android Chrome: drag slider with finger
- [ ] Touch scroll blocked during slider drag
- [ ] Mouse drag still works (no regression)
- [ ] Keyboard still works (SPEC-004)
- [ ] Single mode + Compare mode both work

## Dependencies
- **SPEC-004** (Slider Keyboard) — same handlers, implement together
- **SPEC-012** (Touch Targets) — knob size increase

## Labels
`spec`, `priority:P0`, `frontend`, `touch`, `slider`