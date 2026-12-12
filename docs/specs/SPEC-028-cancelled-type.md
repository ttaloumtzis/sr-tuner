# SPEC-028: BatchItem Cancelled Status Type

**Priority:** P2 (Medium)  
**Files:** `frontend/src/screens/inference/BatchQueue.tsx` (line 112), `frontend/src/store/inferenceStore.ts` (line 19)  
**Dependencies:** None  
**Estimated Effort:** 10 minutes (verification only)

---

## Problem

Verify `BatchItem.status` type includes `"cancelled"` and `updateBatchItem` accepts it.

---

## Goals & Non-Goals

**Goals:**
- Verify TypeScript compiles with no errors
- Verify Cancel button works in BatchQueue
- Status updates to "cancelled" visually

**Non-Goals:**
- No code changes needed — verification only

---

## Verification

### inferenceStore.ts line 19:
```typescript
export interface BatchItem {
  // ...
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  // ...
}
```
✅ Includes `"cancelled"`

### BatchQueue.tsx line 112:
```tsx
onClick={() => updateBatchItem(item.id, { status: "cancelled" })}
```
✅ Passes valid status

### updateBatchItem in store (line 211-216):
```typescript
updateBatchItem: (id, updates) =>
  set((state) => ({
    batchItems: state.batchItems.map((item) =>
      item.id === id ? { ...item, ...updates } : item
    ),
  })),
```
✅ Accepts partial updates including status

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Add "cancelled" to status type** | Already present | N/A — verification only |
| **Add cancel action to store** | `cancelBatchItem(id)` action | `updateBatchItem` already handles partial updates |

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| TypeScript error if type missing | None | N/A | Verified present |
| Cancel button doesn't update UI | Low | Low | `updateBatchItem` merges partial updates |

---

## Acceptance Criteria

- [ ] TypeScript compiles with no errors
- [ ] Cancel button works in BatchQueue
- [ ] Status updates to "cancelled" visually

---

## Implementation

**No code changes needed** — only verification. Mark as complete after `npm run typecheck` passes.

---

## Related Specs

- **SPEC-029** (BatchQueue Virtualization) — same component