## Summary
ImageViewer only supports mouse wheel zoom and mouse drag pan. Touch devices have no pinch-zoom or pan support.

## Spec
See: `docs/specs/SPEC-017-touch-imageviewer.md`

## Requirements
1. **Touch State**:
   ```tsx
   const [touchState, setTouchState] = useState({
     type: 'none' | 'pan' | 'pinch',
     startDist: 0, startScale: 1,
     startPos: { x: 0, y: 0 }, lastPos: { x: 0, y: 0 }
   });
   ```

2. **Touch Handlers**:
   - `handleTouchStart` - detect pinch (2 fingers) vs pan (1 finger when zoomed)
   - `handleTouchMove` - pinch zoom from distance delta, pan from centroid delta
   - `handleTouchEnd` - cleanup, switch pinch→pan when one finger remains
   - Double-tap to reset zoom (300ms threshold)

3. **Attach to Container**:
   ```tsx
   <div
     ref={containerRef}
     onWheel={handleWheel}
     onTouchStart={handleTouchStart}
     onTouchMove={handleTouchMove}
     onTouchEnd={handleTouchEnd}
     style={{ touchAction: zoomable ? 'none' : 'auto' }}
   >
   ```

4. **Respect Reduced Motion** (SPEC-014):
   ```tsx
   const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
   const transition = prefersReducedMotion ? 'none' : 'transform 0.1s ease-out';
   ```

## Acceptance Criteria
- [ ] iOS Safari: pinch-zoom works (2 fingers)
- [ ] iOS Safari: pan works when zoomed (1 finger)
- [ ] Android Chrome: same
- [ ] Double-tap resets zoom
- [ ] Mouse wheel/zoom still works (no regression)
- [ ] Mouse drag pan still works (no regression)
- [ ] Reduced motion: no transform transition
- [ ] No page scroll during pinch/pan

## Dependencies
- **SPEC-LI-3** (ImageViewer Hardening) — same component
- **SPEC-016** (Touch Slider) — similar touch patterns
- **SPEC-014** (Reduced Motion) — applies here

## Labels
`spec`, `priority:P0`, `frontend`, `touch`, `imageviewer`