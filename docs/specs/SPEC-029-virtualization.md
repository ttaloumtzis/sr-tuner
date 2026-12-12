# SPEC-029: BatchQueue Virtualization

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/BatchQueue.tsx`  
**Dependencies:** None  
**Estimated Effort:** 2-3 hours

---

## Problem

BatchQueue renders all items directly (`batchItems.map()`). With 100+ images, causes layout thrashing and poor scroll performance.

---

## Goals & Non-Goals

**Goals:**
- 500-item batch queue scrolls at 60fps
- Memory usage stable (not growing with item count)
- Scrollbar reflects full list height
- Keyboard navigation works (ArrowUp/Down)
- Screen reader announces items correctly
- Bundle size increase < 10KB gzipped

**Non-Goals:**
- Variable height rows (fixed 72px sufficient)
- Infinite scroll / pagination (not needed)
- Horizontal virtualization (not needed)

---

## Requirements

### Add react-window Virtualization

```bash
npm install react-window
npm install -D @types/react-window
```

### Refactor BatchQueue List

```tsx
// BatchQueue.tsx
import { FixedSizeList as List } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer'; // or use fixed height

// Item component (extract from Row callback):
const BatchQueueItem = ({ index, style }: { index: number; style: React.CSSProperties }) => {
  const item = batchItems[index];
  if (!item) return null;
  
  // ... existing Row JSX ...
  return (
    <div style={style}>
      {/* ... existing row content ... */}
    </div>
  );
};

// In render:
<div style={{ flex: 1, minHeight: 0, background: "var(--bg1)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", overflow: "auto" }}>
  <AutoSizer disableHeight>
    {({ width }) => (
      <List
        width={width}
        height={400} // or use container height
        itemCount={batchItems.length}
        itemSize={72} // approximate row height
        itemData={batchItems}
      >
        {BatchQueueItem}
      </List>
    )}
  </AutoSizer>
</div>
```

### Alternative: CSS-Only Virtualization (No Dependency)

If `react-window` not approved, use `react-virtual` (lighter) or implement simple windowing:

```tsx
// Simple windowing: render only visible items + buffer
const [scrollTop, setScrollTop] = useState(0);
const ITEM_HEIGHT = 72;
const VISIBLE_COUNT = Math.ceil(containerHeight / ITEM_HEIGHT) + 4;
const startIndex = Math.max(0, Math.floor(scrollTop / ITEM_HEIGHT) - 2);
const endIndex = Math.min(batchItems.length, startIndex + VISIBLE_COUNT);

// Render spacer divs for scrollbar
<div style={{ height: batchItems.length * ITEM_HEIGHT }}>
  <div style={{ transform: `translateY(${startIndex * ITEM_HEIGHT}px)` }}>
    {batchItems.slice(startIndex, endIndex).map((item, i) => (
      <BatchQueueItem key={item.id} item={item} index={startIndex + i} />
    ))}
  </div>
</div>
```

**Recommendation:** `react-window` — battle-tested, handles variable heights, accessibility.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **CSS-only windowing** | Render visible + buffer items | Manual scrollbar/keyboard/accessibility; `react-window` handles all |
| **react-virtual** | Lighter alternative (~3KB) | Less mature; `react-window` is industry standard |
| **TanStack Virtual** | Headless, framework-agnostic | Larger API surface; overkill for fixed-height rows |
| **Chosen: react-window** | Battle-tested, handles accessibility | Industry standard; handles ARIA, keyboard, scrollbar automatically |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| `react-window` not approved | Medium | High | Document CSS-only alternative; team approval needed before Sprint |
| Bundle size > 10KB | Low | Medium | `react-window` ~5KB + `react-virtualized-auto-sizer` ~3KB = ~8KB gzipped |
| Accessibility regression | Medium | High | `react-window` handles ARIA; test with NVDA/VoiceOver |
| Keyboard nav broken | Medium | High | `react-window` handles ArrowUp/Down; test thoroughly |
| Variable row heights | Low | Medium | Fixed 72px sufficient; `VariableSizeList` if needed |

---

## Acceptance Criteria

- [ ] 500-item batch queue scrolls at 60fps
- [ ] Memory usage stable (not growing with item count)
- [ ] Scrollbar reflects full list height
- [ ] Keyboard navigation works (ArrowUp/Down)
- [ ] Screen reader announces items correctly
- [ ] No layout shift during scroll
- [ ] Bundle size increase < 10KB gzipped

---

## Implementation

1. Install `react-window` + `@types/react-window`
2. Extract `BatchQueueItem` component
3. Replace `.map()` with `FixedSizeList`
4. Add `AutoSizer` for responsive width
5. Test with 500 items

---

## Related Specs

- **SPEC-015** (Pulse Keyframes) — same component
- **SPEC-028** (Cancelled Type) — verified