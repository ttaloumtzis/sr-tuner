# SPEC-005: Duplicate `.si-badge` CSS

**Priority:** P1 (High)  
**Files:** `frontend/src/screens/inference/ScreenInference.css`  
**Dependencies:** None  
**Estimated Effort:** 15 minutes

---

## Problem

`.si-badge` defined twice in `ScreenInference.css` with conflicting styles:

**Definition 1 (lines 48-56):** Used by ModelPanel
```css
.si-badge {
  font-size: 9px;
  color: var(--text);
  border-radius: var(--radius-sm);
  padding: 1px 6px;
  font-family: var(--font-mono);
}
.si-badge-green { background: var(--green-dim); border: 1px solid var(--green)44; }
.si-badge-blue { background: var(--blue-dim); border: 1px solid var(--blue)44; }
```

**Definition 2 (lines 102-113):** Used by ComparisonPanel (inline styles override, but class exists)
```css
.si-badge {
  position: absolute;
  top: 12px;
  padding: 4px 10px;
  border-radius: var(--radius-md);
  font-size: 11px;
  font-weight: 700;
  backdrop-filter: blur(8px);
  color: var(--bg0);
  z-index: 30;
  pointer-events: none;
}
```

Second definition wins, breaking ModelPanel badges.

---

## Goals & Non-Goals

**Goals:**
- ModelPanel badges render correctly (green/blue, 9px, mono, dim backgrounds)
- ComparisonPanel badges unchanged (they use inline styles)
- No duplicate class warning in DevTools

**Non-Goals:**
- Unify badge styles across components (different design intent)
- Remove inline styles from ComparisonPanel (SPEC-002 handles contrast)
- Add new badge variants

---

## Requirements

### 1. Remove Duplicate Definition

Delete lines 102-113 (second `.si-badge` block). ComparisonPanel badges use **inline styles** — they don't use the `.si-badge` class.

### 2. Verify ComparisonPanel Badges

Check `ComparisonPanel.tsx`:
- Line 169-185: LR badge — inline styles ✅
- Line 187-205: SR badge — inline styles ✅
- Line 471-480: Model A badge — inline styles ✅
- Line 483-496: Model B badge — inline styles ✅

No class usage — safe to remove.

### 3. Keep Definition 1

ModelPanel uses:
```tsx
<span className="si-badge si-badge-green">{meta.architecture}</span>
<span className="si-badge si-badge-blue">{meta.scale}×</span>
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Rename second class** | `.si-badge-compare` for ComparisonPanel | ComparisonPanel uses inline styles; class is dead code |
| **Merge both definitions** | Create unified `.si-badge` with modifier classes | Different design intent: ModelPanel = subtle dim badges; ComparisonPanel = prominent absolute-positioned badges |
| **CSS Modules / Scoped CSS** | Use CSS Modules to avoid collision | Over-engineering for single collision; deletion is simpler |
| **Chosen: Delete second definition** | Remove lines 102-113 entirely | ComparisonPanel doesn't use the class; zero risk; minimal change |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| ComparisonPanel secretly uses `.si-badge` | Low | Medium | Verified all 4 badge usages in ComparisonPanel use inline styles; grep confirms no className="si-badge" |
| ModelPanel badge styling breaks | Low | High | Definition 1 preserved; run visual regression test |
| Line numbers drifted from audit date | Medium | Medium | Search for `.si-badge {` (second occurrence) rather than relying on line 102 |

---

## Acceptance Criteria

- [ ] ModelPanel badges render correctly (green/blue, 9px, mono)
- [ ] ComparisonPanel badges unchanged (inline styles)
- [ ] No duplicate class warning in DevTools
- [ ] No visual regression

---

## Implementation

Single deletion in `ScreenInference.css` lines 102-113 (second `.si-badge` block).

---

## Related Specs

- **SPEC-002** (Badge Contrast) — ComparisonPanel badges fixed there
- **SPEC-014** (Reduced Motion) — same file