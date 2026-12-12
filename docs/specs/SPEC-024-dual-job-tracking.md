# SPEC-024: Compare Mode Dual Job Tracking

**Priority:** P0 (Critical)  
**Files:** `frontend/src/screens/inference/ScreenInference.tsx` (lines 108-153, 168, 270-285), `frontend/src/store/inferenceStore.ts` (lines 76, 110)  
**Dependencies:** SPEC-021 (ModelPanel race) — store changes  
**Estimated Effort:** 2-3 hours

---

## Problem

`handleCompareRun` starts both Model A and B inference jobs but only tracks Model A's job ID (`activeJobId`). Model B's SSE events are ignored — progress, errors, and completion for Model B are lost.

Store already has `activeJobIdB` (line 76) but it's never set.

---

## Goals & Non-Goals

**Goals:**
- Both Model A and B inference jobs tracked via SSE
- Progress updates for both models visible in UI
- Errors for both models shown
- Status "done" only when both complete; "error" if either fails
- Preview paths stored for both models (for SPEC-LI-1 compare mode)

**Non-Goals:**
- WebSocket multiplexing (Option B) — backend doesn't support yet
- Polling fallback for Model B (Option C) — deferred if Option A fails
- Backend changes to SSE protocol

---

## Requirements

### 1. Update Store Actions

`inferenceStore.ts` already has:
```ts
activeJobId: string | null;
activeJobIdB: string | null; // Exists but unused
setActiveJobId: (jobId) => set({ activeJobId: jobId });
// NEED: setActiveJobIdB
```

Add:
```ts
setActiveJobIdB: (jobId: string | null) => set({ activeJobIdB: jobId }),
```

### 2. Update `handleCompareRun` to Track Both Jobs

```tsx
const handleCompareRun = useCallback(async () => {
  const s = useInferenceStore.getState();
  // ... validation ...
  
  const runModel = async (model: "A" | "B") => {
    const m = model === "A" ? s.modelA : s.modelB;
    // ... build params ...
    
    try {
      const { startInference } = await import("../../lib/api");
      const res = await startInference(params);
      return { model, jobId: res.job_id, output: params.output, preview_output_path: res.preview_output_path };
    } catch (err) {
      throw err;
    }
  };
  
  store.resetRun();
  store.setStatus("running");
  
  try {
    const results = await Promise.all([runModel("A"), runModel("B")]);
    
    // Store BOTH job IDs
    const resultA = results.find(r => r.model === "A");
    const resultB = results.find(r => r.model === "B");
    
    if (resultA) store.setActiveJobId(resultA.jobId);
    if (resultB) store.setActiveJobIdB(resultB.jobId);
    
    // Store outputs AND preview paths for compare mode
    if (resultA) store.setModelA({ ...s.modelA, outputPath: resultA.output, previewPath: resultA.preview_output_path });
    if (resultB) store.setModelB({ ...s.modelB, outputPath: resultB.output, previewPath: resultB.preview_output_path });
    
  } catch (err) {
    store.setErrorMsg(err instanceof Error ? err.message : String(err));
    store.setStatus("error");
  }
}, [store]);
```

### 3. Dual SSE Listener in `useInferenceSSE`

Option A: Two `EventSource` connections (simple, more connections)
Option B: Single connection with job filter (complex, backend must support)
Option C: Polling fallback for Model B (simpler)

**Recommendation: Option A — Two EventSources** (with polling fallback if connection limits hit)

```tsx
// In useInferenceSSE.ts
useEffect(() => {
  const jobIdA = useInferenceStore.getState().activeJobId;
  const jobIdB = useInferenceStore.getState().activeJobIdB;
  
  // Connect for Job A
  if (jobIdA) connect(jobIdA, 'A');
  
  // Connect for Job B
  if (jobIdB) connect(jobIdB, 'B');
  
  return () => { closeAll(); };
}, [activeJobId, activeJobIdB]);

// connect() stores EventSource in Map keyed by jobId
// onmessage checks event.job_id and applies to correct model
```

### 4. Status Aggregation

- `status = "running"` while either job running
- `status = "done"` when **both** jobs done
- `status = "error"` if **either** job errors (show both errors)
- Progress: show max of both, or combined tile progress

### 5. UI Updates

- ComparisonPanel: show progress for both models
- Error banner: show both errors if both fail

---

## Alternatives Considered

| Alternative | Description | Rejected Because |
|-------------|-------------|------------------|
| **Option B: Single SSE with job filter** | One EventSource, backend filters by job_id | Backend `workers.py` doesn't support multiplexed SSE; would require backend changes |
| **Option C: Polling for Model B** | REST polling every 2s for Model B status | Higher latency, more server load; SSE already works for Model A |
| **WebSocket multiplexing** | Single WebSocket for both jobs | Backend doesn't support WebSockets; major architecture change |
| **Chosen: Option A (Two EventSources)** | Two parallel EventSource connections | Minimal code change; leverages existing SSE infrastructure; backend already supports |

> **Note:** Option A doubles SSE connections (2 per compare run). Browser limit is 6/host (HTTP/1.1) or 100 (HTTP/2). For typical usage this is acceptable. If connection limits become an issue, fall back to Option C.

---

## Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Browser SSE connection limit (6/host) | Medium | High | Document assumption: max 2 compare runs + 1 single = 3 connections. Add polling fallback if exceeded. |
| Server SSE connection exhaustion | Medium | High | Nginx `worker_connections` and `proxy_read_timeout` must support 2× concurrent compare users. Document in deployment. |
| Reconnection storm on server recovery | Medium | Medium | Exponential backoff with jitter (`RECONNECT_BASE_MS=1000`); max retries = 10. |
| Model B events not routed correctly | Medium | High | `onmessage` filters by `event.job_id`; unit test message routing. |
| `activeJobIdB` not cleared on reset | Low | Medium | `resetRun()` clears both `activeJobId` and `activeJobIdB`. |

---

## Acceptance Criteria

- [ ] Model A and B both start inference
- [ ] Both job IDs stored in store (`activeJobId`, `activeJobIdB`)
- [ ] Both SSE streams connected
- [ ] Progress updates for both models visible
- [ ] Errors for both models shown
- [ ] Status "done" only when both complete
- [ ] Status "error" if either fails
- [ ] Preview paths stored for both models (`previewPath` in `ModelConfig`)
- [ ] No regression in single/batch mode

---

## Implementation Notes

- `useInferenceSSE` needs refactor to handle multiple job IDs (Map-based EventSource management)
- Store already has `activeJobIdB` — just needs setter (added in inferenceStore.ts)
- `handleCompareRun` already returns both results — just needs to store both + preview paths
- Backend returns `preview_input_path`/`preview_output_path` for each — use for slider (SPEC-LI-1)

---

## Related Specs

- **SPEC-LI-1** (Previews) — uses both preview paths
- **SPEC-021** (ModelPanel Race) — store changes
- **SPEC-025** (Diff Placeholder) — needs both outputs