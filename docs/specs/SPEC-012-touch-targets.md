# SPEC-012: Touch Target Sizes

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/ComparisonPanel.tsx` (knob), `frontend/src/screens/inference/BatchQueue.tsx` (icon buttons), `frontend/src/screens/inference/SettingsRail.tsx` (checkboxes)  
**Dependencies:** SPEC-016 (Touch Slider) — same knob  
**Estimated Effort:** 30 minutes

---

## Problem

Interactive elements below 44×44pt minimum:
- ComparisonPanel knob: 32×32px
- BatchQueue icon buttons: 24×24px
- SettingsRail checkboxes: 16×16px (hit area)

---

## Goals & Non-Goals

**Goals:**
- All interactive elements ≥44×44px hit area
- Visual size unchanged (knob still looks 32×32, icons 14×14, checkboxes 16×16)
- Touch works on iOS/Android
- No layout shift

**Non-Goals:**
- Increase visual size of elements
- Add new CSS tokens
- Change desktop hover states

---

## Requirements

### 1. ComparisonPanel Knob (Line 222-243)

```tsx
// Current: 32×32 visual + hit area
<div
  className="si-knob"
  style={{
    position: "absolute",
    top: "50%",
    left: `${splitterPct}%`,
    transform: "translate(-50%, -50%)",
    width: 44,      // WAS 32
    height: 44,     // WAS 32
    background: "var(--bg0)",
    border: "2px solid var(--primary)",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 21,
    pointerEvents: "none",
    boxShadow: "var(--shadow-md)",
  }}
>
  {/* Visual knob stays 32×32 */}
  <div style={{ width: 32, height: 32, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
    <span className="si-knob-icon" style={{ color: "var(--primary)", fontSize: 12 }}>◂▸</span>
  </div>
</div>
```

### 2. BatchQueue Icon Buttons (Line 187-198)

```tsx
const iconBtnStyle: React.CSSProperties = {
  width: 44,        // WAS 24
  height: 44,       // WAS 24
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "transparent",
  border: "none",
  borderRadius: "var(--radius-sm)",
  cursor: "pointer",
  color: "var(--muted)",
  transition: "all 0.1s",
  // Visual icon stays 14×14
};
```

### 3. SettingsRail Checkboxes (Lines 131-138, 275-282)

```tsx
// Current checkboxes 16×16 hit area
// Wrap in label with 44×44 hit area:
<label style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", cursor: "pointer", minHeight: 44 }}>
  <input type="checkbox" style={{ width: 16, height: 16, accentColor: "var(--primary)" }} />
  <span>Enable mixed precision</span>
</label>
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Increase visual size** | Make knob 44×44 visually | Changes design; knob should stay 32×32 visually |
| **CSS pseudo-element hit area** | `::before { width: 44px; height: 44px; }` on element | More complex; inline style container is simpler |
| **React Native `hitSlop` equivalent** | Custom `hitSlop` prop | Not standard in React web; container wrapper is standard |
| **Chosen: Container wrapper with visual child** | 44×44 container, 32×32 visual child | Minimal code; visual unchanged; standard pattern |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Layout shift from larger containers | Low | Medium | `pointerEvents: "none"` on knob; checkboxes in flex label |
| Visual size change perceived | None | N/A | Visual child elements unchanged size |
| SettingsRail checkbox layout breaks | Low | Medium | Label wrapper preserves flex alignment; test both checkboxes |
| BatchQueue icon buttons overlap | Low | Low | Buttons in flex container with gap; 44px fits |

---

## Acceptance Criteria

- [ ] All interactive elements ≥44×44px hit area
- [ ] Visual size unchanged (knob still looks 32×32)
- [ ] Touch works on iOS/Android
- [ ] No layout shift
- [ ] TypeScript compiles

---

## Implementation

CSS-only changes — increase container sizes, keep visual elements same.

---

## Related Specs

- **SPEC-016** (Touch Slider) — same knob
- **SPEC-011** (Responsive Grid) — mobile layout