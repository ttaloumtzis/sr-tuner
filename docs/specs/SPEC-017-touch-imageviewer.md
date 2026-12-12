# SPEC-017: Touch Zoom/Pan in ImageViewer

**Priority:** P0 (Critical)  
**Files:** `frontend/src/components/ui/ImageViewer.tsx` (lines 56-76, 136-186)  
**Dependencies:** None  
**Estimated Effort:** 2-3 hours

---

## Problem

`ImageViewer` only supports mouse wheel zoom and mouse drag pan. Touch devices have no pinch-zoom or pan support.

---

## Goals & Non-Goals

**Goals:**
- iOS Safari: pinch-zoom works (2 fingers)
- iOS Safari: pan works when zoomed (1 finger)
- Android Chrome: same
- Double-tap resets zoom
- Mouse wheel/zoom still works (no regression)
- Mouse drag pan still works (no regression)
- Reduced motion: no transform transition
- No page scroll during pinch/pan

**Non-Goals:**
- Momentum/inertia scrolling
- Three-finger gestures
- Rotation gesture
- Centered pinch zoom (transform-origin) — advanced, future

---

## Requirements

### 1. State for Touch Handling

```tsx
const [touchState, setTouchState] = useState<{
  type: 'none' | 'pan' | 'pinch';
  startDist: number;
  startScale: number;
  startPos: { x: number; y: number };
  lastPos: { x: number; y: number };
}>({ type: 'none', startDist: 0, startScale: 1, startPos: { x: 0, y: 0 }, lastPos: { x: 0, y: 0 } });
```

### 2. Touch Event Handlers

```tsx
const handleTouchStart = useCallback((e: React.TouchEvent) => {
  if (!zoomable) return;
  
  if (e.touches.length === 2) {
    // Pinch zoom
    const touch1 = e.touches[0];
    const touch2 = e.touches[1];
    const dist = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
    
    setTouchState({
      type: 'pinch',
      startDist: dist,
      startScale: scale,
      startPos: { x: 0, y: 0 },
      lastPos: { x: 0, y: 0 }
    });
  } else if (e.touches.length === 1 && scale > 1) {
    // Pan when zoomed
    const touch = e.touches[0];
    setTouchState({
      type: 'pan',
      startDist: 0,
      startScale: scale,
      startPos: { x: touch.clientX - position.x, y: touch.clientY - position.y },
      lastPos: { x: touch.clientX, y: touch.clientY }
    });
  }
}, [zoomable, scale, position]);

const handleTouchMove = useCallback((e: React.TouchEvent) => {
  if (!zoomable || touchState.type === 'none') return;
  
  if (touchState.type === 'pinch' && e.touches.length === 2) {
    const touch1 = e.touches[0];
    const touch2 = e.touches[1];
    const dist = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
    const newScale = Math.min(Math.max(touchState.startScale * (dist / touchState.startDist), 0.1), 10);
    setScale(newScale);
  } else if (touchState.type === 'pan' && e.touches.length === 1) {
    const touch = e.touches[0];
    setPosition({
      x: touch.clientX - touchState.startPos.x,
      y: touch.clientY - touchState.startPos.y
    });
  }
  
  e.preventDefault(); // Prevent page scroll
}, [zoomable, touchState]);

const handleTouchEnd = useCallback((e: React.TouchEvent) => {
  if (e.touches.length === 0) {
    setTouchState({ type: 'none', startDist: 0, startScale: 1, startPos: { x: 0, y: 0 }, lastPos: { x: 0, y: 0 } });
  } else if (e.touches.length === 1 && touchState.type === 'pinch') {
    // Switch to pan with remaining finger
    const touch = e.touches[0];
    setTouchState({
      type: 'pan',
      startDist: 0,
      startScale: scale,
      startPos: { x: touch.clientX - position.x, y: touch.clientY - position.y },
      lastPos: { x: touch.clientX, y: touch.clientY }
    });
  }
}, [touchState, scale, position]);
```

### 3. Attach to Container

```tsx
<div
  ref={containerRef}
  className="image-viewer"
  onWheel={handleWheel}
  onTouchStart={handleTouchStart}
  onTouchMove={handleTouchMove}
  onTouchEnd={handleTouchEnd}
  style={{ ..., touchAction: zoomable ? 'none' : 'auto' }}
>
```

### 4. Double-Tap to Reset Zoom

```tsx
const lastTap = useRef(0);
const handleTouchEnd = useCallback((e: React.TouchEvent) => {
  const now = Date.now();
  if (now - lastTap.current < 300 && e.touches.length === 0) {
    // Double tap
    resetView();
    lastTap.current = 0;
  } else {
    lastTap.current = now;
  }
  // ... existing touch end logic
}, [...]);
```

### 5. Respect Reduced Motion

```tsx
const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const transition = prefersReducedMotion ? 'none' : 'transform 0.1s ease-out';
```

Apply to image transform style.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Pointer Events** | Unified mouse+touch via `onPointerDown/Move/Up` | Touch events sufficient; existing mouse handlers work |
| **Hammer.js / Gesture library** | Use gesture library | Overkill; native touch events sufficient |
| **CSS `touch-action: pan-y`** | Allow vertical scroll only | ImageViewer is full-viewport; `touch-action: none` correct |
| **Chosen: Native touch events** | Separate touch handlers parallel to mouse | Reuses existing `scale`/`position` state; minimal new code |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Touch conflicts with mouse handlers | Medium | Medium | Test both input modes; `touchAction: none` prevents browser gestures |
| Pinch zoom center not at fingers | Medium | Medium | Advanced: use `transform-origin` at midpoint; MVP scales from center |
| Touch events conflict with SPEC-016 slider | Low | Medium | ImageViewer separate component; different container |
| Double-tap conflicts with single-tap | Low | Low | 300ms threshold standard; test on iOS/Android |

---

## Acceptance Criteria

- [ ] iOS Safari: pinch-zoom works (2 fingers)
- [ ] iOS Safari: pan works when zoomed (1 finger)
- [ ] Android Chrome: same
- [ ] Double-tap resets zoom
- [ ] Mouse wheel/zoom still works (no regression)
- [ ] Mouse drag pan still works (no regression)
- [ ] Reduced motion: no transform transition
- [ ] No page scroll during pinch/pan

---

## Implementation Notes

- Use `touchAction: 'none'` on container when zoomable to prevent browser gestures
- Track touch state in ref/state to distinguish pinch vs pan
- Clamp scale 0.1x–10x (existing)
- Center pinch zoom on midpoint between fingers (advanced: use transform-origin)

---

## Related Specs

- **SPEC-LI-3** (ImageViewer Hardening) — same component, different issues
- **SPEC-016** (Touch Slider) — similar touch patterns
- **SPEC-014** (Reduced Motion) — applies here