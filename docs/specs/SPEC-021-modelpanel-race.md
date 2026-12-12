# SPEC-021: ModelPanel Race Condition

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/ModelPanel.tsx` (lines 35-71)  
**Dependencies:** SPEC-001 (Dropdown) — uses Dropdown  
**Estimated Effort:** 1 hour

---

## Problem

`ModelPanel` fetches instances on mount, then tries to pre-select `store.instance`. But `store.instance` may be set **after** fetch completes (async), causing stale/empty version dropdown.

---

## Goals & Non-Goals

**Goals:**
- No race: stored instance always loads versions correctly
- Changing instance clears versions immediately
- Store instance changes from outside (e.g., preselect) trigger version fetch
- Works with SPEC-001 (Dropdown ARIA) and SPEC-013 (Dropdown Skeletons)

**Non-Goals:**
- Change `listInstances` API
- Add caching layer for instances
- Modify store structure

---

## Requirements

### 1. Restructure Instance Fetch Effect

```tsx
// Current: fetch instances, then check store.instance (race)
// New: fetch instances, then in SAME effect apply store state

useEffect(() => {
  let mounted = true;
  
  (async () => {
    try {
      const { listInstances } = await import("../../lib/api");
      const list = await listInstances();
      
      if (!mounted) return;
      
      setInstances(list.map((i) => ({ value: i.name, label: i.name })));
      const meta: Record<string, { architecture: string | null; scale: number | null }> = {};
      for (const i of list) meta[i.name] = { architecture: i.architecture, scale: i.scale };
      setInstanceMeta(meta);
      
      // Apply stored instance AFTER instances are set
      const storedInstance = store.instance;
      if (storedInstance && list.some((i) => i.name === storedInstance) && store.version) {
        setSelInstance(storedInstance);
        try {
          const { getInstanceVersions } = await import("../../lib/api");
          const vlist = await getInstanceVersions(storedInstance);
          if (mounted) setVersions(vlist);
          // ... rest of version logic
        } catch {
          if (mounted) setVersions([]);
        }
      }
    } catch {
      if (mounted) setInstances([]);
    }
  })();
  
  return () => { mounted = false; };
}, []); // Empty deps — runs once on mount
```

### 2. Add Reactive Effect for Store Changes

```tsx
// Separate effect: react to store.instance changes AFTER initial load
useEffect(() => {
  const storedInstance = store.instance;
  if (storedInstance && instances.some((i) => i.value === storedInstance) && store.version) {
    // Only if we already have instances loaded
    if (selInstance !== storedInstance) {
      setSelInstance(storedInstance);
      // Fetch versions...
    }
  } else if (!storedInstance) {
    setSelInstance(null);
    setVersions([]);
  }
}, [store.instance, store.version, instances, selInstance]);
```

### 3. Clear Versions When Instance Cleared

```tsx
const handleInstanceChange = async (name: string) => {
  setSelInstance(name || null);
  setVersions([]); // Clear immediately
  // ... rest
};
```

### 4. Show Loading Skeletons (SPEC-013)

While `instances` empty and not error: show skeleton options in dropdown.

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Single effect with store.instance in deps** | `useEffect(() => { ... }, [store.instance])` | Runs on every store change; complex to avoid double-fetch |
| **Fetch versions first, then instances** | Reverse order | Instances list needed for dropdown; versions depend on instance |
| **Suspense + React Query** | Use TanStack Query for data fetching | Adds dependency; overkill for single component |
| **Chosen: Two effects (mount + reactive)** | Mount fetches + applies stored; separate reactive effect | Clean separation; mount loads data; reactive handles external changes |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Mounted flag race condition | Medium | Medium | `mounted` flag + `if (!mounted) return` in async; standard pattern |
| Double version fetch on mount | Low | Medium | First effect sets instances; second effect only runs if `instances` populated |
| Version fetch fails silently | Medium | Medium | Try/catch in both effects; setVersions([]) on error |
| Store.instance changes before instances loaded | Medium | Medium | Second effect checks `instances.some(...)` before reacting |

---

## Acceptance Criteria

- [ ] No race: stored instance always loads versions correctly
- [ ] Changing instance clears versions immediately
- [ ] Store instance changes from outside (e.g., preselect) trigger version fetch
- [ ] No console errors/warnings
- [ ] Works with SPEC-001 (Dropdown ARIA)
- [ ] Shows skeletons while loading (SPEC-013)

---

## Implementation

Two `useEffect` hooks in `ModelPanel.tsx` replacing current one (lines 35-71).

---

## Related Specs

- **SPEC-001** (Dropdown ARIA) — dropdown used here
- **SPEC-013** (Dropdown Skeletons) — loading state
- **SPEC-024** (Dual Job Tracking) — store changes from compare mode