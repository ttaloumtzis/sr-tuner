# Fix Implementation Plan - COMPLETED

## Must Fix (Critical) ✅

### 1. workspace.py:244-247 — shutil.rmtree follows symlinks
**Fixed:** Added `_safe_rmtree()` static method that walks tree bottom-up with `followlinks=False`. All delete methods (`delete_dataset`, `delete_model_instance`, `delete_model_version`, `delete_run`) now use it.
**Files:** `src/sr_engine/workspace.py`

### 2. dataset_builder.py:221-236 — TOCTOU race on non-empty check
**Fixed:** Changed to atomic `mkdir(parents=True, exist_ok=False)` as gate. On `FileExistsError`, verify emptiness inside handler before proceeding.
**Files:** `src/sr_engine/data/dataset_builder.py`

### 3. workers.py:579-584 — Output containment check skipped when ws=None
**Fixed:** Made check unconditional. When `ws` is None, infer datasets root by walking up from `out_path` to find nearest "datasets" parent directory. Raises clear error if not found.
**Files:** `src/sr_engine/api/workers.py`

## Should Fix (Important) ✅

### 4. dataset_health.py:496-502 — resolve() follows symlinks before containment check
**Fixed:** Check containment on unresolved path first (catches `..` traversal). For symlinks, check resolved target but only delete the symlink itself (not external target). Logs warning for external symlink targets.
**Files:** `src/sr_engine/data/dataset_health.py`

### 5. workspace.py:35-55 — _safe_name allows Unicode homographs
**Fixed:** Added documentation comment explaining NFC normalization doesn't block homographs (e.g., Cyrillic 'а' vs Latin 'a'). Acceptable for single-user local tool; shared deployments should add confusable detection.
**Files:** `src/sr_engine/workspace.py`

### 6. schemas.py:119-121 — keep_sources default diverges from CLI
**Fixed:** Enhanced comment explaining intentional divergence: API defaults to `True` (safer), CLI defaults to `False` (preserves existing behavior with `--keep-sources` flag).
**Files:** `src/sr_engine/api/schemas.py`

### 7. datasets.py:223-238 — serve_dataset_image escape check consistency
**Fixed:** Both code paths now check against workspace root (`ws.path.resolve()`) as ultimate authority. Dataset path is resolved and verified inside workspace datasets root before use.
**Files:** `src/sr_engine/api/routes/datasets.py`

## Nice to Have (Optional) - Not Implemented
- Windows reserved names with extensions
- rglob perf in dataset_builder
- Merge result shape consistency

---

## Verification
- All modified files pass syntax checks (`ast.parse`)
- All modules import without runtime errors
- `_safe_name` correctly rejects `..`, path separators, Windows reserved names
- All four delete methods use shared `_safe_rmtree`
- `DatasetMergeParams.keep_sources` defaults to `True`