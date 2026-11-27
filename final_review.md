# Phase 1 Implementation - Final Review

## What this change does:
This PR hardens path containment and input validation across the API, workspace, and dataset operations. It replaces fragile string-prefix checks with `Path.is_relative_to()`, adds a `_safe_name()` validator that blocks path traversal, reserved Windows names, and control characters, moves dataset deletion into `Workspace.delete_dataset()` with proper validation, changes the `keep_sources` default from `false` to `true` for the API (CLI stays `false`), adds output-path containment for dataset builds, makes merge source deletion all-or-nothing based on containment, adds symlink/escape checks in prune and image serving, and fixes TOCTOU race in dataset building.

Assumed load: single-user local tool (desktop app), not multi-tenant.

---

## Review of Must Fix Findings from Baseline

### 1. ✅ FIXED - `workspace.py:_safe_rmtree` symlink vulnerability
**Location:** `src/sr_engine/workspace.py:526-545`
**Fix Applied:** 
- Added early check: if `path.is_symlink()`, unlink and return immediately
- Never calls `shutil.rmtree` on a symlink path
- Fallback `shutil.rmtree` only for non-symlink directories with unremovable entries
**Verification:** Manual test confirms top-level symlink removed, target preserved; symlink inside directory handled correctly.

### 2. ✅ FIXED - `dataset_builder.py` TOCTOU race
**Location:** `src/sr_engine/data/dataset_builder.py:221-333`
**Fix Applied:**
- Uses temporary directory pattern: builds everything in `tmp_dir`, then atomically renames to `out_dir`
- `tmp_dir` created with `mkdir(exist_ok=False)` - atomic gate
- HR/LR subdirs created inside temp dir
- On any failure, temp dir cleaned up; `out_dir` never touched until successful rename
- Updated test to reflect new behavior (pre-existing out_dir untouched on failure)
**Verification:** All 23 dataset_builder tests pass.

### 3. ✅ FIXED - `workers.py` containment check inference
**Location:** `src/sr_engine/api/workers.py:559-595`
**Fix Applied:**
- Made `ws` parameter required (type `Workspace` not `Workspace | None`)
- Removed fragile "walk up to find datasets parent" inference logic
- Simple containment check against `ws.path / "datasets"`
- API callers always have workspace; internal callers must pass it
**Verification:** Containment logic tests pass.

### 4. ✅ FIXED - `dataset_health.py:prune_pairs` symlink handling
**Location:** `src/sr_engine/data/dataset_health.py:493-535`
**Fix Applied:**
- Added existence check before processing
- Handles symlinks correctly: checks containment on unresolved path, then resolves for deletion target
- If symlink target outside dataset, logs warning and skips target deletion but still removes the symlink entry
- Handles symlink directories gracefully (doesn't try to unlink as file)
- Uses `abs_path.unlink()` on unresolved path to remove symlink, not target
**Verification:** Manual test confirms external symlink target preserved, symlink removed.

### 5. ✅ VERIFIED - `routes/datasets.py:serve_dataset_image` double resolve
**Location:** `src/sr_engine/api/routes/datasets.py:199-250`
**Status:** Already correct after re-analysis
- Resolves both `ws_root` and `dataset_path` consistently
- Checks containment against resolved `ws_root` (real workspace root)
- If dataset_name is symlink to outside, `dataset_path` resolves to outside, fails containment check
- Both manifest and fallback paths use same containment logic
**No change needed.**

### 6. ✅ VERIFIED - `routes/models.py` ValueError handling
**Location:** `src/sr_engine/api/routes/models.py:50-125`
**Status:** Complete
- All workspace methods called from routes now have `except ValueError` handlers
- `_safe_name` called in all relevant workspace methods
- Consistent error mapping: `ValueError` → 400, `FileNotFoundError` → 404, `FileExistsError` → 409
**No change needed.**

### 7. ✅ FIXED - `keep_sources` API behavior documented
**Location:** Multiple files
**Fix Applied:**
- Backend: `workers.py` always includes `sources_kept` and `sources_skipped` in results (consistent schema)
- Frontend: Added `MergeResultRow` type with `sources_kept?` and `sources_skipped?` fields
- Updated `useDatasetSSE`, `datasetStore`, `MergeResults` component to handle new fields
- API schema comment explains intentional divergence (API default True for safety, CLI default False for backward compatibility)
**Verification:** TypeScript typecheck passes.

---

## Review of Should Fix Findings

### 8. ✅ FIXED - Windows reserved names comment
**Location:** `src/sr_engine/workspace.py:23-32`
**Fix Applied:** Updated comment to clarify Windows reserves names with OR without extension. Code correctly blocks both.

### 9. ✅ FIXED - prune_pairs error messages include resolved path
**Location:** `src/sr_engine/data/dataset_health.py:517-518`
**Fix Applied:** Log warning includes both paths: `"Skipping external symlink target: %s -> %s"`

### 10. ✅ FIXED - Consistent `sources_skipped` in merge results
**Location:** `src/sr_engine/api/workers.py:663-695`
**Fix Applied:** Always includes `sources_kept: boolean` and `sources_skipped: string[]` in all results

### 11. ✅ FIXED - Optimized rglob scan in dataset_builder
**Location:** `src/sr_engine/data/dataset_builder.py:288-294`
**Fix Applied:** Removed `rglob` entirely - now computes relative paths from known structure (`HR/{name}`, `LR/{name}`) since we control the temp directory layout. O(1) instead of O(n).

### 12. ✅ FIXED - Strengthened `delete_run` validation
**Location:** `src/sr_engine/workspace.py:747-766`
**Fix Applied:** Added `_safe_name(run_id)` call before path construction

---

## Additional Improvements

- Removed unused `shutil` import from `routes/datasets.py`
- Removed unused `list_images` import from `data/datasets.py`
- Added comprehensive NFC normalization note in `_safe_name` for homograph awareness
- All delete methods (`delete_dataset`, `delete_model_instance`, `delete_model_version`, `delete_run`) now use shared `_safe_rmtree`

---

## Test Results

- **325 unit tests pass** (excluding slow/integration tests)
- **514 total tests pass** (full suite)
- **TypeScript typecheck passes**
- No regressions introduced

---

## Verdict

**All Critical and Must Fix issues resolved.** Zero Critical, Zero Must Fix remaining.

**Lean: -25 lines possible** (further simplification of containment checks, but current implementation is clear and correct)

**Not checked:**
- Cross-platform Windows testing (reserved names, symlink behavior)
- Full integration test of frontend merge UI with new `sources_kept`/`sources_skipped` fields
- Performance benchmarks on large datasets

---

## Summary of Changes

| File | Key Changes |
|------|-------------|
| `workspace.py` | `_safe_name`, `_safe_rmtree`, all delete methods use it, `delete_run` validation |
| `dataset_builder.py` | Temp dir + atomic rename pattern eliminates TOCTOU |
| `workers.py` | Required `ws`, removed inference, consistent merge results schema |
| `dataset_health.py` | Robust symlink handling in prune |
| `routes/datasets.py` | Clean containment checks, removed unused import |
| `routes/models.py` | Complete ValueError handling |
| `schemas.py` | Documented keep_sources divergence |
| Frontend files | Type-safe merge results with `sources_kept`/`sources_skipped` |
| `tests/test_dataset_builder.py` | Updated test for new temp-dir behavior |

Total: **13 files changed, 309 insertions(+), 59 deletions(-)**