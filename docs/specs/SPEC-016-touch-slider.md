# SPEC-016: Touch Drag for Comparison Slider

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/ComparisonPanel.tsx` (lines 60-64, 208-243)  
**Dependencies:** SPEC-004 (keyboard) — implement together  
**Estimated Effort:** 1-2 hours

---

## Problem

Comparison slider only supports mouse drag. Touch devices (tablets, touchscreen laptops) cannot use the slider at all.

---

## Goals & Non-Goals

**Goals:**
- iOS Safari: drag slider with finger
- Android Chrome: drag slider with finger
- Touch scroll blocked during slider drag
- Mouse drag still works (no regression)
- Keyboard still works (SPEC-004)
- Single mode + Compare mode both work

**Non-Goals:**
- Pinch-to-zoom on slider (ImageViewer handles zoom)
- Multi-finger gestures (single touch drag only)
- Momentum/inertia scrolling

---

## Requirements

### 1. Add Touch Event Handlers

Add to `ComparisonPanel` component:

```tsx
const touchStart = useRef<{ x: number; pct: number } | null>(null);

const handleTouchStart = useCallback((e: React.TouchEvent) => {
  if (mode === "compare" && viewMode !== "slider") return;
  if (mode === "single") {} // always allow
  
  const touch = e.touches[0];
  const rect = containerRef.current?.getBoundingClientRect();
  if (!rect) return;
  
  touchStart.current = {
    x: touch.clientX,
    pct: splitterPct
  };
  
  // Prevent page scroll during drag
  e.currentTarget.style.touchAction = "none";
}, [mode, viewMode, splitterPct]);

const handleTouchMove = useCallback((e: React.TouchEvent) => {
  if (!touchStart.current || !containerRef.current) return;
  
  const touch = e.touches[0];
  const rect = containerRef.current.getBoundingClientRect();
  const deltaX = touch.clientX - touchStart.current.x;
  const deltaPct = (deltaX / rect.width) * 100;
  const newPct = Math.max(2, Math.min(98, touchStart.current.pct + deltaPct));
  
  onSplitterPctChange(newPct);
  
  e.preventDefault(); // Prevent scroll
}, [onSplitterPctChange]);

const handleTouchEnd = useCallback(() => {
  touchStart.current = null;
  if (containerRef.current) {
    containerRef.current.style.touchAction = "";
  }
}, []);
```

### 2. Attach to Container

In both single and compare slider JSX, add to the container div:

```tsx
<div
  ref={containerRef}
  onMouseDown={startDrag}
  onTouchStart={handleTouchStart}
  onTouchMove={handleTouchMove}
  onTouchEnd={handleTouchEnd}
  // ... existing props
>
```

### 3. CSS Touch Action

Add to `ScreenInference.css`:
```css
.si-compare {
  touch-action: none; /* Prevent scroll when dragging slider */
}
```

Or inline on container:
```tsx
style={{ ..., touchAction: "none" }}
```

### 4. Knob Touch Target

Increase knob hit area to 44×44px minimum (see SPEC-012):
```tsx
<div
  className="si-knob"
  style={{
    ...,
    width: 44,
    height: 44,
    // Visual knob stays 32×32 via inner element
  }}
>
  <div style={{ width: 32, height: 32, ... }}>◂▸</div>
</div>
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Pointer Events** | Use `onPointerDown/Move/Up` for unified mouse+touch | More complex; touch events sufficient; mouse handlers exist |
| **Hammer.js / Gesture library** | Use gesture library | Overkill; native touch events sufficient |
| **CSS `touch-action: pan-y`** | Allow vertical scroll only | Slider is horizontal; `touch-action: none` is correct |
| **Chosen: Native touch events** | Separate touch handlers parallel to mouse | Reuses existing `onSplitterPctChange`; minimal new code; works with existing mouse handlers |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Touch conflicts with mouse handlers | Medium | Medium | Test both input modes; `touchAction: none` prevents browser gestures |
| Touch scroll not blocked | Medium | High | `e.preventDefault()` on `touchMove` + `touchAction: none` on container |
| iOS Safari `touchAction` not respected | Medium | Medium | Test on iOS 15+; inline `style={{ touchAction: "none" }}` as fallback |
| Touch events conflict with SPEC-017 ImageViewer | Low | Medium | ImageViewer separate component; different container |

---

## Acceptance Criteria

- [ ] iOS Safari: drag slider with finger
- [ ] Android Chrome: drag slider with finger
- [ ] Touch scroll blocked during slider drag
- [ ] Mouse drag still works (no regression)
- [ ] Keyboard still works (SPEC-004)
- [ ] Single mode + Compare mode both work

---

## Implementation Notes

- Reuse `containerRef` and `onSplitterPctChange` from mouse handlers
- `touchStart` ref tracks initial position + percentage
- `preventDefault()` on `touchMove` stops page scroll
- `touchAction: none` on container prevents browser gestures

---

## Related Specs

- **SPEC-004** (Slider Keyboard) — same handlers, implement together
- **SPEC-012** (Touch Targets) — knob size increase
- **SPEC-017** (Touch ImageViewer) — separate component
- **SPEC-014** (Reduced Motion) — slider animation