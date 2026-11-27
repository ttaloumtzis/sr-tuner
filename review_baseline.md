# Phase 1 Implementation Review - Baseline Assessment

## What this change does:
This PR hardens path containment and input validation across the API, workspace, and dataset operations. It replaces fragile string-prefix checks with `Path.is_relative_to()`, adds a `_safe_name()` validator that blocks path traversal, reserved Windows names, and control characters, moves dataset deletion into `Workspace.delete_dataset()` with proper validation, changes the `keep_sources` default from `false` to `true` for the API (CLI stays `false`), adds output-path containment for dataset builds, makes merge source deletion all-or-nothing based on containment, and adds symlink/escape checks in prune and image serving.

Assumed load: single-user local tool (desktop app), not multi-tenant.

---

## Must Fix Findings

### 1. `workspace.py:_safe_rmtree` - Symlink attack surface remains (CRITICAL)
**Location:** `src/sr_engine/workspace.py:739-759`
**What this is:** `_safe_rmtree` walks tree with `followlinks=False` and unlinks files, then rmdirs directories.
**Problem:** `os.walk(..., followlinks=False)` does NOT follow symlinks to directories, but it WILL visit symlinks that are files (since they're in `files` list). When `os.unlink()` is called on a symlink file, it removes the symlink itself (correct). However, the walk does not recurse into symlink directories, so files inside a symlink directory are never visited - they remain orphaned. Worse: if a symlink directory points outside, its contents are not deleted (good), but the symlink itself remains as a dangling entry in the parent. The fallback `shutil.rmtree(path)` at the end WILL follow symlinks and could delete outside the workspace if the top-level path is a symlink.
**Concrete case:** Dataset dir is a symlink to `/tmp/outside`. `_safe_rmtree` calls `os.walk` on it - walk sees it's a symlink (not a dir), so `dirs` is empty, `files` is empty. Then `os.rmdir(path)` fails (not a dir), falls back to `shutil.rmtree(path)` which follows the symlink and deletes `/tmp/outside`.
**Fix:** Check if `path` is a symlink at the start. If so, `os.unlink(path)` and return. Never call `shutil.rmtree` on a symlink.

### 2. `dataset_builder.py` - TOCTOU not fully fixed (MUST FIX)
**Location:** `src/sr_engine/data/dataset_builder.py:221-250`
**What this is:** Build function creates output directory atomically, then creates HR/LR subdirs inside.
**Problem:** The atomic `mkdir(exist_ok=False)` creates `out_dir`. But then `extract_frames` creates `out_dir_hr` and `batch_degrade` creates `out_dir_lr`. If another process creates `out_dir` between our mkdir and the subdir creation, we proceed but the subdirs may already exist with content. The check only validates `out_dir` emptiness, not HR/LR.
**Concrete case:** Process A creates `out_dir` (empty). Process B creates `out_dir/HR` and puts files in it. Process A proceeds, `extract_frames` writes to `out_dir/HR` (already exists), mixes frames.
**Fix:** Create `out_dir`, `out_dir_hr`, `out_dir_lr` atomically in sequence with `exist_ok=False`, or use a unique temp directory and rename at the end.

### 3. `workers.py` - Containment check inference is fragile (MUST FIX)
**Location:** `src/sr_engine/api/workers.py:581-605`
**What this is:** When `ws=None`, code walks up from `out_path` to find a parent named "datasets".
**Problem:** This assumes directory structure. If user passes `/home/user/project/datasets/mydata`, it finds `datasets`. But if they pass `/home/user/project/data` (no datasets parent), it fails. More dangerously: if there's a `datasets` directory anywhere in the path (e.g., `/home/datasets/user/project/out`), it incorrectly accepts it.
**Concrete case:** User runs build with `--out /home/datasets/evil/output`. Code finds `/home/datasets` as root, allows it. But workspace is actually at `/home/user/ws`.
**Fix:** Require `ws` parameter for API callers. For internal callers without ws, either pass ws or have explicit config. Don't guess from path.

### 4. `dataset_health.py:prune_pairs` - Symlink handling incomplete (MUST FIX)
**Location:** `src/sr_engine/data/dataset_health.py:493-535`
**What this is:** Checks unresolved path for containment, then resolves for deletion target.
**Problem:** The unresolved path check `abs_path.is_relative_to(dataset_dir)` - but `abs_path` comes from `_resolve_pair` which returns `dataset_dir / rel`. If `rel` is `HR/symlink.png` where symlink points outside, `abs_path` is the symlink (inside dataset), so check passes. Then `resolved_path = abs_path.resolve()` gets external target. Code correctly skips deleting external target but still unlinks the symlink. However: if `_resolve_pair` returns the external target directly (via manifest), the unresolved check would fail. Need to verify `_resolve_pair` behavior.
**Also:** The `removed_rel.add(str(abs_path.relative_to(dataset_dir)))` uses unresolved path - correct. But if `abs_path` is a symlink to a directory, `abs_path.unlink()` removes the symlink, but `abs_path.relative_to(dataset_dir)` may fail if it's not a file.
**Fix:** Verify `_resolve_pair` never returns external paths. Add explicit check that `abs_path` exists and is inside dataset_dir before processing.

### 5. `routes/datasets.py:serve_dataset_image` - Double resolve inconsistency (MUST FIX)
**Location:** `src/sr_engine/api/routes/datasets.py:203-255`
**What this is:** Serves images from dataset, checks both manifest path and fallback scan against workspace root.
**Problem:** Line 208: `dataset_path = (ws_root / "datasets" / dataset_name).resolve()`. This resolves symlinks in dataset_name. If dataset_name is a symlink to outside, `dataset_path` becomes outside path. Then line 213 checks `dataset_path.is_relative_to(datasets_root)` - but `datasets_root` is also resolved, so if both resolve to same outside location, check could pass incorrectly.
**Concrete case:** `/ws/datasets/myds` -> symlink to `/outside/ds`. `ws_root` = `/ws`, `datasets_root` = `/ws/datasets`. `dataset_path` = `/outside/ds`. Check: `/outside/ds == /ws/datasets`? No. `/outside/ds.is_relative_to(/ws/datasets)`? No. Raises 404. OK.
But: if `/ws/datasets` is a symlink to `/mnt/data`, and `/ws/datasets/myds` is a symlink to `/mnt/data/myds`, then `datasets_root` = `/mnt/data`, `dataset_path` = `/mnt/data/myds`. Check passes. Then `full_path = (dataset_path / rel_path).resolve()` - if rel_path is a symlink, resolves to target. Check against `ws_root` (/ws) - but `/mnt/data/myds/HR/img.png` is not relative to `/ws`. Would incorrectly reject valid files.
**Fix:** Don't resolve `ws_root` and `datasets_root` - use them as-is for containment checks, or resolve consistently and check against resolved workspace root.

### 6. `routes/models.py` - ValueError handling added but workspace methods may raise other exceptions (MUST FIX)
**Location:** `src/sr_engine/api/routes/models.py:56-113`
**What this is:** Added `except ValueError` to catch `_safe_name` errors.
**Problem:** `ws.create_model_instance`, `ws.get_model_instance`, etc. can raise `ValueError` from `_safe_name`, but also `FileNotFoundError`, `FileExistsError`. The new catch handles `ValueError` but what about other validation errors? Also, `_safe_name` is called in workspace methods, so the ValueError bubbles up. But the workspace methods also do their own path validation (e.g., `is_relative_to`) which could raise `ValueError` from `is_relative_to` on Windows cross-drive paths. This is handled but untested.
**Fix:** Ensure all workspace methods that call `_safe_name` only raise `ValueError` for invalid names, not for other path issues. Test cross-drive scenarios.

### 7. `schemas.py` - keep_sources default divergence undocumented in API spec (MUST FIX)
**Location:** `src/sr_engine/api/schemas.py:119-123`
**What this is:** API default `True`, CLI default `False`.
**Problem:** The comment explains the divergence but external API consumers (scripts, integrations) will get different behavior than CLI users. No OpenAPI/docs update. This is a breaking behavior change for API users.
**Fix:** Either align defaults (both True for safety) or add explicit documentation in API reference. At minimum, the API response should indicate whether sources were kept/deleted.

---

## Should Fix Findings

### 8. `workspace.py:_safe_name` - Windows reserved names with extensions (SHOULD FIX)
**Location:** `src/sr_engine/workspace.py:49-52`
**What this is:** Checks `base = name.split(".")[0].upper()` against reserved list.
**Problem:** Windows reserves `CON`, `PRN`, `AUX`, `NUL`, `COM1-9`, `LPT1-9` WITH OR WITHOUT extensions. Current code blocks `CON.txt` (base=CON), but comment says "extensions are allowed" - this is contradictory. Actually Windows blocks both `CON` and `CON.txt`. Current code correctly blocks both, but comment is wrong.
**Fix:** Update comment to reflect reality: "Windows reserves these names with or without extension."

### 9. `dataset_health.py:prune_pairs` - Error message includes unresolved path (SHOULD FIX)
**Location:** `src/sr_engine/data/dataset_health.py:500, 508`
**What this is:** Failed entries include `str(abs_path)` which is unresolved.
**Problem:** If `abs_path` is a symlink, error shows symlink path not target. For debugging, resolved path would be more useful.
**Fix:** Include both paths in error: `f"{abs_path} -> {resolved_path}"`

### 10. `workers.py:run_dataset_merge` - `sources_skipped` only added when outside (SHOULD FIX)
**Location:** `src/sr_engine/api/workers.py:690-700`
**What this is:** When all sources inside, `sources_skipped` key not added to result dict.
**Problem:** Frontend expects consistent schema. Missing key vs empty array.
**Fix:** Always include `sources_skipped: []` in results.

### 11. `dataset_builder.py` - `rglob("*")` scans entire tree (SHOULD FIX)
**Location:** `src/sr_engine/data/dataset_builder.py:238`
**What this is:** `any(p.is_file() for p in out_dir.rglob("*"))` checks for any files.
**Problem:** On large existing datasets, this walks entire tree. The fast-path `next(out_dir.iterdir())` only checks immediate children.
**Fix:** Check only immediate children first; if they're all dirs, do bounded-depth scan (max 2 levels) since HR/LR are direct children.

### 12. `workspace.py` - `delete_run` uses `_safe_rmtree` but run_id validation is weak (SHOULD FIX)
**Location:** `src/sr_engine/workspace.py:763-772`
**What this is:** Validates `run_id` with regex `run_[A-Za-z0-9_]+`.
**Problem:** Doesn't prevent `run_../../../etc` - but `_safe_name` is not called on `run_id`. The regex allows underscore but not path separators. However, if someone passes `run_foo/bar`, regex fails. But `run_foo..bar` passes regex but `_safe_name` would catch `..`. Need to call `_safe_name(run_id)` or ensure regex is sufficient.
**Fix:** Call `_safe_name(run_id)` before constructing path, or tighten regex.

---

## Nice to Have

### 13. `routes/datasets.py` - Removed `shutil` import but may be used elsewhere (NICE)
**Location:** `src/sr_engine/api/routes/datasets.py:1`
**What this is:** `import shutil` removed.
**Check:** Grep shows no other use of shutil in this file. OK.

### 14. `data/datasets.py` - Removed `list_images` import (NICE)
**Location:** `src/sr_engine/data/datasets.py:8`
**What this is:** Removed unused import.
**Check:** Verify `list_images` not used elsewhere in file. Appears clean.

---

## Not Checked
- Frontend integration: `datasetStore.ts` default change (`mergeKeepSources: true`) - not traced through all callers
- API docs / OpenAPI spec update for `keep_sources` default change
- Cross-platform testing (Windows reserved names, symlink behavior)
- Performance impact of new containment checks on large datasets
- Integration tests for the new validation paths

---

## Verdict: Fix 1, 2, 3, 4, 5, 6, 7 first.

**Lean: -15 lines possible** (remove rglob deep scan, simplify containment logic, deduplicate error handling)