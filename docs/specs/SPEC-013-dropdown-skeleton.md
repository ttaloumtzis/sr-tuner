# SPEC-013: Dropdown Loading Skeletons

**Priority:** P2 (Medium)  
**Files:** `frontend/src/components/ui/Dropdown.tsx`, `frontend/src/screens/inference/ModelPanel.tsx`, `frontend/src/screens/inference/CompareModels.tsx`  
**Dependencies:** SPEC-001 (Dropdown ARIA) — modifies same component  
**Estimated Effort:** 30 minutes

---

## Problem

Instance/Version dropdowns show empty while fetching. Should show skeleton options.

---

## Goals & Non-Goals

**Goals:**
- Dropdown shows 3 skeleton lines while loading
- Skeletons use existing `.skeleton` class from theme.css
- No layout shift when data loads
- Works in ModelPanel and CompareModels

**Non-Goals:**
- Custom skeleton animation (theme.css has pulse animation)
- Configurable skeleton count per dropdown (default 3 is fine)
- Animated transition from skeletons to options

---

## Requirements

### 1. Add Skeleton Support to Dropdown

```tsx
// Dropdown.tsx - add props:
interface DropdownProps {
  // ... existing
  loading?: boolean;
  skeletonCount?: number; // default 3
}

// In render, when open && loading:
const menu = open
  ? ReactDOM.createPortal(
      <div className="dropdown-menu" style={menuStyle}>
        {loading
          ? Array.from({ length: skeletonCount || 3 }, (_, i) => (
              <div key={i} className="dropdown-option skeleton skeleton-text-md" style={{ height: 32, margin: 2, borderRadius: "var(--radius-sm)" }} />
            ))
          : resolved.map((opt) => (
              // ... existing option render
            ))
        </div>,
      document.body
    )
  : null;
```

### 2. Use in ModelPanel

```tsx
// ModelPanel.tsx
const [instancesLoading, setInstancesLoading] = useState(true);

useEffect(() => {
  setInstancesLoading(true);
  // ... fetch
  setInstancesLoading(false);
}, []);

<Dropdown
  value={selInstance ?? ""}
  options={instances}
  onChange={handleInstanceChange}
  placeholder="Select model…"
  loading={instancesLoading}
/>
```

Same for versions dropdown.

### 3. Use in CompareModels

```tsx
// CompareModels.tsx
const [instancesLoading, setInstancesLoading] = useState(true);

<Dropdown
  value={config.instance ?? ""}
  options={instances}
  onChange={onInstanceChange}
  placeholder="— Select Instance —"
  loading={instancesLoading}
/>
```

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Stale-while-revalidate** | Show stale options while fetching fresh | Complex; dropdown data is small; loading <200ms |
| **Disabled dropdown until loaded** | Disable trigger until data ready | Worse UX; user sees disabled dropdown not why |
| **Progressive disclosure** | Show "Loading..." text only | Skeleton better communicates "options coming" |
| **Chosen: Skeleton options** | Show 3 skeleton lines matching option height | Matches option height; no layout shift; uses existing theme.css |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Skeleton height doesn't match option height | Low | Medium | Use same `height: 32` as option; test with axe-core |
| Loading state flicker on fast fetch | Medium | Low | Only show skeletons if `loading` true; 200ms fetch barely shows |
| Theme.css `.skeleton` class missing | High | Blocker | Verify `.skeleton` + `.skeleton-text-md` exist in `theme.css` |
| Dropdown open/close flicker | Low | Medium | `loading` only affects content inside open portal; open state unchanged |

---

## Acceptance Criteria

- [ ] Dropdown shows 3 skeleton lines while loading
- [ ] Skeletons use existing `.skeleton` class from theme.css
- [ ] No layout shift when data loads
- [ ] Works in ModelPanel and CompareModels
- [ ] TypeScript compiles

---

## Implementation

1. Add `loading`/`skeletonCount` props to Dropdown
2. Render skeletons in menu when loading
3. Add loading state to ModelPanel and CompareModels

---

## Related Specs

- **SPEC-001** (Dropdown ARIA) — same component
- **SPEC-021** (ModelPanel Race) — same component