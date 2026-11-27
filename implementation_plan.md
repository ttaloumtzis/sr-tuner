# Implementation Plan - Phase 1 Fixes

## Priority Order (Must Fix First)

### Task 1: Fix `_safe_rmtree` symlink vulnerability (CRITICAL)
**File:** `src/sr_engine/workspace.py:739-759`
**Issue:** Fallback `shutil.rmtree` follows symlinks; top-level symlink not handled
**Fix:** 
1. Check if `path` is a symlink at start - if so, `os.unlink(path)` and return
2. In walk, skip symlink directories entirely (already done via `followlinks=False`)
3. Never call `shutil.rmtree` on a path that could be a symlink
4. Only use `shutil.rmtree` as fallback for non-symlink directories with unremovable entries

### Task 2: Fix TOCTOU in `build_from_video` (MUST FIX)
**File:** `src/sr_engine/data/dataset_builder.py:221-250`
**Issue:** Atomic mkdir on `out_dir` but HR/LR subdirs created later without atomicity
**Fix:**
1. Create `out_dir`, `out_dir_hr`, `out_dir_lr` all with `exist_ok=False` in sequence
2. Or use temp directory + atomic rename pattern (more robust)
3. Clean up on any failure

### Task 3: Fix containment check inference in workers.py (MUST FIX)
**File:** `src/sr_engine/api/workers.py:581-605`
**Issue:** Walking up to find "datasets" parent is fragile and insecure
**Fix:**
1. Make `ws` parameter required for `run_dataset_build` (API callers always have it)
2. Remove the inference logic entirely
3. Update internal callers to pass `ws` or handle explicitly

### Task 4: Fix prune_pairs symlink handling (MUST FIX)
**File:** `src/sr_engine/data/dataset_health.py:493-535`
**Issue:** Unresolved path check may pass for symlinks; `_resolve_pair` behavior unclear
**Fix:**
1. Audit `_resolve_pair` to ensure it never returns external paths
2. Add explicit `abs_path.exists()` and containment check before processing
3. Handle symlink directories correctly (don't try to unlink as file)

### Task 5: Fix serve_dataset_image double resolve inconsistency (MUST FIX)
**File:** `src/sr_engine/api/routes/datasets.py:203-255`
**Issue:** Resolving both dataset_path and ws_root creates inconsistency with symlinks
**Fix:**
1. Use consistent resolution strategy: resolve workspace root once, use for all checks
2. Don't resolve dataset_path - check containment on unresolved path first
3. Or resolve both to real paths and check against resolved workspace root

### Task 6: Verify routes/models.py ValueError handling completeness (MUST FIX)
**File:** `src/sr_engine/api/routes/models.py:56-113`
**Issue:** Need to ensure all workspace validation errors are caught
**Fix:**
1. Audit all workspace methods called from routes for exception types
2. Ensure consistent error handling pattern

### Task 7: Document keep_sources API behavior divergence (MUST FIX)
**File:** `src/sr_engine/api/schemas.py` and docs
**Issue:** API default True vs CLI default False not documented for API consumers
**Fix:**
1. Add explicit note in API response / OpenAPI schema
2. Update API reference documentation

---

## Should Fix (After Must Fix)

### Task 8: Fix Windows reserved names comment
### Task 9: Improve prune_pairs error messages
### Task 10: Consistent sources_skipped in merge results
### Task 11: Optimize rglob scan in dataset_builder
### Task 12: Strengthen delete_run validation

---

## Dependencies
- Task 1 (safe_rmtree) must complete before Tasks 2, 4, 5 can be fully validated
- Task 3 is independent
- Task 6 is independent
- Task 7 is documentation only

---

## Parallel Execution Groups
**Group A (Independent):**
- Task 1: safe_rmtree fix
- Task 3: workers containment fix
- Task 6: routes/models error handling
- Task 7: documentation

**Group B (Depends on Task 1):**
- Task 2: dataset_builder TOCTOU
- Task 4: prune_pairs
- Task 5: serve_dataset_image

**Group C (After all):**
- Tasks 8-12: Should Fix items