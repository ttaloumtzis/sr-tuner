## Summary
Compare mode starts both Model A and B inference jobs but only tracks Model A's job ID. Model B's SSE events are ignored.

## Spec
See: `docs/specs/SPEC-024-dual-job-tracking.md`

## Requirements
1. **Store Actions** (already partially done in inferenceStore.ts):
   - `activeJobIdB: string | null` ✅ (exists)
   - `setActiveJobIdB: (jobId) => set({ activeJobIdB: jobId })` ✅ (added)

2. **Update `handleCompareRun`**:
   - Start both Model A and B inference jobs via `Promise.all`
   - Store BOTH job IDs: `setActiveJobId` + `setActiveJobIdB`
   - Store outputs AND preview paths for compare mode (for SPEC-LI-1)

3. **Dual SSE Listener in `useInferenceSSE`**:
   - Option A: Two `EventSource` connections (recommended)
   - Refactor to `Map<jobId, EventSource>` for cleanup
   - `onmessage` filters by `event.job_id` and routes to correct model

4. **Status Aggregation**:
   - `status = "running"` while either job running
   - `status = "done"` when **both** jobs done
   - `status = "error"` if **either** job errors (show both errors)
   - Progress: show max of both, or combined tile progress

5. **UI Updates**:
   - ComparisonPanel: show progress for both models
   - Error banner: show both errors if both fail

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

## Dependencies
- **SPEC-LI-1** (Previews) — uses both preview paths
- **SPEC-021** (ModelPanel Race) — store changes
- **SPEC-025** (Diff Placeholder) — needs both outputs

## Critical Path
Enables SPEC-LI-1 compare mode. Must complete before LI-1 compare mode integration.

## Implementation Notes
- `useInferenceSSE` needs refactor to handle multiple job IDs (Map-based EventSource management)
- Store already has `activeJobIdB` — just needs setter (added in inferenceStore.ts)
- `handleCompareRun` already returns both results — just needs to store both + preview paths
- Backend returns `preview_input_path`/`preview_output_path` for each — use for slider (SPEC-LI-1)

## Labels
`spec`, `priority:P0`, `frontend`, `sse`, `compare-mode`