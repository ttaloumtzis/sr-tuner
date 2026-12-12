# SPEC-015: Pulse Keyframes for BatchQueue

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/BatchQueue.tsx` (line 17), `frontend/src/screens/inference/ScreenInference.css`  
**Dependencies:** None  
**Estimated Effort:** 10 minutes

---

## Problem

BatchQueue running status icon uses undefined animation:
```tsx
running: <span style={{ color: "var(--primary)", animation: "pulse 1.5s ease-in-out infinite" }}>⏳</span>
```

No `@keyframes pulse` defined anywhere.

---

## Goals & Non-Goals

**Goals:**
- Running status icon pulses (or static if removed)
- No console "keyframes not found" warnings
- TypeScript compiles

**Non-Goals:**
- Custom pulse animation per component
- Add new animation tokens
- Pulse animation for other components

---

## Requirements

### Add Keyframes to ScreenInference.css

```css
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
```

Or add to `theme.css` for global use (recommended for consistency).

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Remove animation entirely** | Static ⏳ icon for running | Running state should be visually distinct; pulse is good UX |
| **CSS-in-JS keyframes** | Define in BatchQueue.tsx | Not reusable; CSS keyframes are global |
| **Use existing spinner** | Reuse existing spinner component | Running is inline status, not full spinner |
| **Chosen: Define in theme.css** | Global `@keyframes pulse` in `theme.css` | Reusable; consistent; single source of truth |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `theme.css` not loaded in all contexts | Low | Low | BatchQueue only used in inference screen; `ScreenInference.css` imports `theme.css` |
| Pulse too distracting | Low | Low | Opacity 1→0.4 is subtle; test with users if needed |
| Animation not respected in reduced-motion | Low | Medium | Add `@media (prefers-reduced-motion: reduce) { .pulse { animation: none; } }` |

---

## Acceptance Criteria

- [ ] Running status icon pulses (or static if removed)
- [ ] No console "keyframes not found" warnings
- [ ] TypeScript compiles

---

## Implementation

Add `@keyframes pulse` to `theme.css` (recommended) or `ScreenInference.css`.

---

## Related Specs

- **SPEC-029** (BatchQueue Virtualization) — same component