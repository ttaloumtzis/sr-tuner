# sr-tuner — audit fix plan

> **For the implementing agent:** read this whole file before editing. Every fix below states the exact file, symbol, current behavior, required behavior, and the test that proves it. Do not infer extra scope. If a line number has moved, find the symbol with `grep -n "<symbol>" <file>`.
>
> Baseline commit: run `git rev-parse --short HEAD` and write it here before starting: `________________`.

---

## 1. Mission

Fix the 18 findings from the read-only audit. The priorities are:

1. Stop the destructive path bugs (data loss).
2. Make the local API trustworthy (thread-safe SSE, strict CORS, non-blocking validation).
3. Fix the remaining correctness and speed issues.
4. Delete dead code.

No new features. No new dependencies. No Rust changes. No refactors beyond what each fix requires.

---

## 2. Non-negotiable constraints

- Python `>=3.11,<3.13` (`pyproject.toml`). `Path.is_relative_to()` is available.
- Keep the existing code style: 4-space indent, type hints, short docstrings, `log = get_logger(__name__)` or `logging.getLogger(__name__)` as already used in the file.
- Do not change `Workspace.resolve_dataset()` — the CLI depends on it accepting absolute and CWD-relative paths.
- Do not change the CLI behavior. All fixes are in `src/sr_engine/api/`, `src/sr_engine/data/`, `src/sr_engine/models/`, `src/sr_engine/workspace.py`, and the two frontend files named below.
- Do not add auth tokens, sessions, or a database. CORS + localhost binding is the agreed security boundary for this pass.
- Do not rewrite the SSE bus. Only make `publish()` thread-safe and bound the queue.
- Do not touch `src-tauri/`.
- Do not commit the untracked root `package-lock.json`; it is not part of this work.
- Every destructive fix gets a test that asserts the target file/folder **still exists** after the bad call.
- Keep commits small and in the phase order below.

---

## 3. Environment and commands

```bash
# from repo root
uv sync --group dev
uv pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision

# tests (same filter as CI)
uv run pytest tests/ -m "not gpu and not slow and not network" -q

# lint (CI runs this)
uv run ruff check src/

# frontend
cd frontend && npm test && npm run build

# Rust is not changed; only run this if you touched src-tauri (you should not)
cd src-tauri && cargo check
```

Test style in this repo:

- Async route tests use `@pytest.mark.anyio` and call the route function directly with an explicit `ws` argument. See `tests/test_models_api.py` for the pattern.
- Fixtures for datasets live in `tests/conftest.py` (`_create_dataset_with_manifest`, `minimal_dataset_with_manifest`).
- There is no `httpx`/`TestClient` dependency. Prefer direct function calls over HTTP where possible.

---

## 4. Work order

Four commits, in this order. Each commit must leave the suite green.

| Commit | Phase | Fixes |
|---|---|---|
| `fix(api): safe paths and non-destructive defaults` | 1 | FIX-01, FIX-02, FIX-03, FIX-04, FIX-18 |
| `fix(api): thread-safe SSE, strict CORS, non-blocking validation` | 2 | FIX-05, FIX-06, FIX-08, FIX-11 |
| `fix(engine): safe checkpoint load and cheaper scans` | 3 | FIX-07, FIX-09, FIX-10, FIX-12, FIX-13, FIX-14, FIX-15 |
| `chore: remove duplicate scanner and unused schema` | 4 | FIX-16, FIX-17 |

Branch name: `fix/audit-hardening`.

---

## 5. Shared rules

### 5.1 Name validation (only new helper)

Add to `src/sr_engine/workspace.py`, at module level after the constants:

```python
_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")


def _safe_name(name: str) -> str:
    """Reject names that could escape their parent directory."""
    if not _NAME_RE.fullmatch(name):
        raise ValueError(f"Invalid name: {name!r}")
    return name
```

Rules:

- A valid name starts with a letter or digit and contains only letters, digits, `.`, `_`, `-`.
- `..`, `.`, absolute paths, and names containing `/` or `\` are rejected.
- `ValueError` is the contract for a bad name. Routes translate it to HTTP 400.
- Call `_safe_name` at the top of every method that joins a user-supplied name to a path.

### 5.2 Containment check

Replace every string-prefix check with path containment:

```python
# before
if not str(path).startswith(str(ws.path)):
    raise HTTPException(403, "Path is outside the workspace")

# after
if not path.resolve().is_relative_to(ws.path.resolve()):
    raise HTTPException(403, "Path is outside the workspace")
```

`Workspace.__init__` already resolves `self.path`, so `ws.path.resolve()` is a no-op but keeps the rule uniform.

Sites in `src/sr_engine/api/routes/datasets.py` (current lines): 43, 83, 93, 111, 132, 145, 171, 194, 238. Do all of them.

---

## 6. Fixes

### FIX-01 — Path traversal in delete endpoints

**Severity:** Must
**Phase:** 1
**Files:** `src/sr_engine/workspace.py`, `src/sr_engine/api/routes/datasets.py`, `src/sr_engine/api/routes/models.py`

**Current behavior**

- `routes/datasets.py:184-195` (`delete_dataset`) does `ws.path / "datasets" / dataset_name`, checks `is_dir()` and `startswith`, then `shutil.rmtree`.
- `workspace.py:200-230` (`create_model_instance`), `232-247` (`get_model_instance`), `427-436` (`delete_model_instance`) join `name` onto `self.path / "models"` with no validation.
- `routes/models.py:51-58` (`instance_info`), `62-72` (`create_instance`), `93-100` (`instance_versions`), `102-108` (`delete_instance`) pass the URL segment straight through.

**Problem**

`DELETE /api/datasets/%2e%2e` becomes `ws/datasets/..` (= workspace), passes both checks, and `rmtree` deletes the workspace. `DELETE /api/models/instances/..%2F..` resolves outside the workspace. `startswith` also accepts sibling paths such as `/home/u/ws-evil`.

**Required behavior**

- Bad names raise `ValueError`; routes return 400.
- Only a direct child of `models/` or `datasets/` can be created, read, or deleted.
- Deletion always operates on the resolved path.

**Implementation steps**

1. Add `_safe_name` per section 5.1.
2. In `Workspace`, call `name = _safe_name(name)` at the top of:
   - `create_model_instance`
   - `get_model_instance`
   - `delete_model_instance`
   - `delete_model_version` (validate `instance_name`; keep the existing `v\d+` check for `version`)
3. Add this method to `Workspace` (near the dataset helpers, e.g. after `resolve_dataset`):

```python
def delete_dataset(self, name: str) -> None:
    """Delete a dataset directory by name.

    Raises:
        ValueError: If the name is invalid or escapes the datasets directory.
        FileNotFoundError: If the dataset does not exist.
    """
    _safe_name(name)
    datasets_root = (self.path / "datasets").resolve()
    dataset_path = (datasets_root / name).resolve()
    if dataset_path == datasets_root or not dataset_path.is_relative_to(datasets_root):
        raise ValueError(f"Invalid dataset name: {name!r}")
    if not dataset_path.is_dir():
        raise FileNotFoundError(f"Dataset '{name}' not found")
    shutil.rmtree(dataset_path)
```

4. Replace the body of the `delete_dataset` route:

```python
@router.delete("/{dataset_name}")
async def delete_dataset(
    dataset_name: str,
    ws: Workspace = Depends(get_workspace),
):
    try:
        ws.delete_dataset(dataset_name)
    except ValueError as e:
        raise HTTPException(400, str(e))
    except FileNotFoundError as e:
        raise HTTPException(404, str(e))
    return {"deleted": dataset_name}
```

5. In `routes/models.py`, add `except ValueError as e: raise HTTPException(400, str(e))` to `instance_info`, `create_instance`, `instance_versions`, and `delete_instance`. `delete_version` already catches `ValueError`.
6. Apply section 5.2 to all nine `startswith` sites in `routes/datasets.py`.

**Tests**

- `tests/test_workspace.py`:
  - `test_create_model_instance_rejects_traversal` — `pytest.raises(ValueError)` for `".."`, `"../.."`, `"a/b"`, `"/abs"`.
  - `test_get_model_instance_rejects_traversal` — same inputs.
  - `test_delete_model_instance_rejects_traversal` — create a sibling directory `tmp_path / "victim"`, call with `"../victim"`, assert `ValueError` and `victim` still exists.
  - `test_delete_dataset_rejects_traversal` — create `tmp_path / "victim"`, call `ws.delete_dataset("../victim")`, assert `ValueError` and `victim` still exists.
- `tests/test_datasets.py` (or a new `tests/test_datasets_api.py`):
  - `test_delete_dataset_traversal_returns_400` — `await datasets_module.delete_dataset("..", ws)`, assert `HTTPException.status_code == 400`.
  - `test_delete_dataset_sibling_prefix_returns_400` — workspace at `tmp/ws`, sibling at `tmp/ws-evil`; call with `"../../ws-evil"`, assert 400 and sibling intact.

**Acceptance:** every traversal test leaves the victim file/folder untouched.

**Gotchas**

- `create_model_instance` currently raises `FileExistsError`; keep that for valid duplicate names. `ValueError` is only for invalid names.
- Do not apply `_safe_name` to `resolve_dataset`; it is used by the CLI with paths.

---

### FIX-02 — Prune deletes arbitrary files

**Severity:** Must
**Phase:** 1
**Files:** `src/sr_engine/data/dataset_health.py`, `src/sr_engine/api/routes/datasets.py`

**Current behavior**

`prune_pairs` (`dataset_health.py:463-527`) iterates `rel_paths` and calls `_resolve_pair` (`421-460`). When the path is not in the manifest and does not start with `HR/` or `LR/`, `_resolve_pair` returns `[dataset_dir / rel]` (line 460), then `prune_pairs` calls `abs_path.unlink()`.

**Problem**

A client-supplied `files` entry such as `"../../../../home/user/.ssh/id_rsa"` is deleted. The route (`datasets.py:169-180`) checks only `params.path`, never the `files` list.

**Required behavior**

- Reject the whole request before deleting anything if any entry is absolute or contains a `..` part.
- After resolution, only unlink paths inside the dataset directory.
- Manifest entries are also untrusted: apply the containment check to every resolved path.

**Implementation steps**

1. At the top of `prune_pairs`, resolve the dataset directory and validate the list:

```python
dataset_dir = Path(dataset_dir).resolve()

for rel in rel_paths:
    p = Path(rel)
    if p.is_absolute() or ".." in p.parts:
        raise ValueError(f"Invalid prune path: {rel!r}")
```

2. In the deletion loop, resolve each path and skip anything that escapes:

```python
for abs_path in _resolve_pair(dataset_dir, Path(rel)):
    abs_path = abs_path.resolve()
    if not abs_path.is_relative_to(dataset_dir):
        failed.append((str(abs_path), ValueError("path escapes dataset")))
        continue
    try:
        if abs_path.is_file():
            abs_path.unlink()
        if abs_path.is_relative_to(dataset_dir):
            removed_rel.add(str(abs_path.relative_to(dataset_dir)))
    except OSError as e:
        failed.append((str(abs_path), e))
```

3. Leave `_resolve_pair` unchanged; the containment check is the guard.
4. `prune_black_frames` calls `prune_pairs`, so it inherits the fix. Do not duplicate the check there.

**Tests**

- `tests/test_dataset_health.py`, class `TestPrunePairs`:
  - `test_prune_rejects_parent_traversal` — create `victim.png` in `tmp_path`, call `prune_pairs(dataset, ["../../victim.png"])`, assert `pytest.raises(ValueError)` and `victim.png` exists.
  - `test_prune_rejects_absolute_path` — `str(victim.resolve())` raises `ValueError` and the file exists.
  - `test_prune_skips_manifest_escape` — write a manifest entry `{"hr": "../../victim.png", "lr": "../../victim.png"}`, call `prune_pairs(dataset, ["HR/frame_0001.png"])`; the normal pair is removed and `victim.png` still exists.

**Acceptance:** no test file outside the dataset is deleted.

**Gotchas**

- Raising `ValueError` fails the whole prune job with a clear message. That is intentional: no partial deletion on a bad request.
- `failed` is a list of `(path, exception)`; a `ValueError` is acceptable there.

---

### FIX-03 — Merge deletes source datasets by default

**Severity:** Must
**Phase:** 1
**Files:** `src/sr_engine/api/schemas.py`, `src/sr_engine/api/workers.py`, `frontend/src/store/datasetStore.ts`

**Current behavior**

- `schemas.py:120`: `keep_sources: bool = False`.
- `datasetStore.ts:199`: `mergeKeepSources: false`.
- `workers.py:659-662`: after a successful merge, `shutil.rmtree(src)` for every source when `keep_sources` is false.
- The UI toggle (`MergeSettings.tsx`) is labelled “Keep source datasets (don't delete after merge)” and reads the store default.

**Problem**

The default action destroys the originals. A merge that succeeds for one scale group and fails for another leaves some sources already deleted.

**Required behavior**

- Default is keep.
- Deleting sources is explicit opt-in.
- Even when opted in, only delete directories inside the merge input root.

**Implementation steps**

1. `schemas.py`: `keep_sources: bool = True`.
2. `datasetStore.ts:199`: `mergeKeepSources: true`.
3. `workers.py`, inside `run_dataset_merge`, after `datasets_root = Path(params["input"])`:

```python
datasets_root = datasets_root.resolve()
```

4. Replace the deletion block:

```python
if not params.get("keep_sources", True):
    for r in results:
        for src in r.source_datasets:
            src_path = Path(src).resolve()
            if not src_path.is_relative_to(datasets_root):
                log.warning("Refusing to delete source outside datasets root: %s", src_path)
                continue
            shutil.rmtree(src_path)
```

5. Do not change `merge_datasets()` in `dataset_merge.py`; it only copies.

**Tests**

- `tests/test_dataset_merge.py` (or `tests/test_datasets_api.py`): call `run_dataset_merge` with default params on two source datasets and assert both source directories still exist and the merged output exists.
- Add a second test with `keep_sources=False` and assert the sources are gone.
- If `run_dataset_merge` is awkward to test directly, test the API route with a fake `tasks`/`events` object, following the existing worker test style.

**Acceptance:** default merge keeps every source directory.

**Gotchas**

- The frontend toggle now starts on. No label change is needed; the label already says “Keep”.
- `run_dataset_merge` receives `params["input"]`; resolve it once and reuse.

---

### FIX-04 — Build deletes an existing output folder

**Severity:** Must
**Phase:** 1
**Files:** `src/sr_engine/data/dataset_builder.py`, `src/sr_engine/api/workers.py`, `src/sr_engine/api/routes/datasets.py`

**Current behavior**

`build_from_video` (`dataset_builder.py:205-306`) writes into `out_dir`, and on any exception runs:

```python
except Exception:
    if out_dir.exists():
        shutil.rmtree(out_dir)
    raise
```

`routes/datasets.py:60-78` (`build_dataset`) passes `params.out` through with no validation.

**Problem**

If `out` points at an existing folder (a dataset, Documents, anything), a failed build deletes it.

**Required behavior**

- Never delete a directory that existed before the call.
- Refuse an existing non-empty output directory up front with a clear error.
- Require API builds to write under `ws.path/datasets`.

**Implementation steps**

1. At the top of `build_from_video`, before the `try`:

```python
if out_dir.exists() and any(out_dir.iterdir()):
    raise FileExistsError(
        f"Output directory already exists and is not empty: {out_dir}"
    )
```

2. Keep the existing `except: rmtree` block. With step 1, it only removes a directory this call created (or an empty pre-existing directory, which holds no data).
3. In `run_dataset_build` (`workers.py:559+`), after `out_path` is computed:

```python
if out_path is not None and ws is not None:
    datasets_root = (ws.path / "datasets").resolve()
    if not out_path.resolve().is_relative_to(datasets_root):
        raise ValueError("Output directory must be inside the workspace datasets folder")
```

4. Leave `build_from_preprocessed` alone for this fix; it does not rmtree. Its manifest behavior is FIX-09.

**Tests**

- `tests/test_dataset_builder.py`:
  - `test_build_refuses_existing_non_empty_output` — create `out_dir` with a file, call `build_from_video(...)`, assert `FileExistsError` and the file still exists. Reuse the ffmpeg mocks already in this file so the test does not run ffmpeg.
  - `test_build_failure_does_not_delete_preexisting_output` — if the existing mocks allow a forced validation failure, assert the pre-existing file survives.
- `tests/test_datasets_api.py` (or the worker test): `out` outside the workspace raises `ValueError`.

**Acceptance:** no test deletes a directory that existed before the call.

**Gotchas**

- The CLI calls `build_from_video` directly and may legitimately target an external folder. The new guard only refuses an existing non-empty folder; a fresh external folder is still allowed.
- If the UI supports an external output directory, the `run_dataset_build` check must be relaxed; confirm the UI always uses `datasets/` before shipping. The UI does (`ScreenDatasetSetup` writes under the project `datasets/`).

---

### FIX-05 — SSE publish is not thread-safe

**Severity:** Must
**Phase:** 2
**Files:** `src/sr_engine/api/event_manager.py`, `src/sr_engine/api/app.py`

**Current behavior**

`SSEEventManager.publish()` (`event_manager.py:24-32`) calls `q.put_nowait(event)` from plain worker threads. The docstring says “thread-safe”, but `asyncio.Queue` is not, and `put_nowait` from another thread does not wake the event loop's selector.

**Problem**

Step events can sit unread until an unrelated request wakes the loop. The UI freezes on the last step while training continues. This is the most user-visible bug in the audit.

**Required behavior**

- `publish()` may be called from any thread.
- The event is delivered by the event loop.
- Works in tests/CLI where no loop is bound (fallback).

**Implementation steps**

1. Replace the class body in `event_manager.py` with the following shape (keep `subscribe` as-is):

```python
import asyncio
import json
import logging
import threading

log = logging.getLogger(__name__)

_MAX_QUEUE = 1000


class SSEEventManager:
    """Per-job event bus for SSE streaming."""

    def __init__(self) -> None:
        self._queues: dict[str, asyncio.Queue] = {}
        self._lock = threading.Lock()
        self._loop: asyncio.AbstractEventLoop | None = None

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        """Remember the server loop so worker threads can publish safely."""
        self._loop = loop

    def _get_or_create(self, job_id: str) -> asyncio.Queue:
        with self._lock:
            if job_id not in self._queues:
                self._queues[job_id] = asyncio.Queue(maxsize=_MAX_QUEUE)
            return self._queues[job_id]

    def _enqueue(self, q: asyncio.Queue, event: dict | None) -> None:
        try:
            q.put_nowait(event)
        except asyncio.QueueFull:
            try:
                q.get_nowait()
            except asyncio.QueueEmpty:
                pass
            q.put_nowait(event)

    def publish(self, job_id: str, event: dict | None) -> None:
        """Push an event to the job's queue from any thread."""
        q = self._get_or_create(job_id)
        if self._loop is not None and self._loop.is_running():
            self._loop.call_soon_threadsafe(self._enqueue, q, event)
        else:
            self._enqueue(q, event)
```

2. In `app.py`, import `asyncio` and bind the loop in `lifespan` before `yield`:

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging()
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    events.bind_loop(asyncio.get_running_loop())
    log.info("API server starting up")
    yield
    log.info("API server shutting down")
```

3. Do not change the worker call sites; they already call `events.publish(...)`.

**Tests**

- New `tests/test_event_manager.py`:

```python
import asyncio
import threading

import pytest

from sr_engine.api.event_manager import SSEEventManager


@pytest.mark.anyio
async def test_publish_from_thread_reaches_subscriber():
    mgr = SSEEventManager()
    mgr.bind_loop(asyncio.get_running_loop())
    agen = mgr.subscribe("job1")
    task = asyncio.create_task(agen.__anext__())
    threading.Thread(
        target=mgr.publish, args=("job1", {"type": "step"}), daemon=True
    ).start()
    assert await asyncio.wait_for(task, timeout=1.0) == 'data: {"type": "step"}\n\n'


@pytest.mark.anyio
async def test_queue_is_bounded_and_keeps_newest():
    mgr = SSEEventManager()
    mgr.bind_loop(asyncio.get_running_loop())
    for i in range(1500):
        mgr.publish("job2", {"i": i})
    await asyncio.sleep(0)  # let call_soon_threadsafe callbacks run
    q = mgr._get_or_create("job2")
    assert q.qsize() <= 1000
    last = q._queue[-1]
    assert last == {"i": 1499}
```

**Acceptance:** the thread test passes reliably (run it 20 times: `uv run pytest tests/test_event_manager.py -q --count` is not installed, so run it in a loop if needed).

**Gotchas**

- `asyncio.Queue` is created in `_get_or_create`, which may run in a worker thread. On Python 3.11 the queue does not bind a loop at construction, so this is safe.
- Do not use `asyncio.run_coroutine_threadsafe` with a coroutine that awaits `put`; `put_nowait` via `call_soon_threadsafe` is enough and never blocks.
- Keep the `None` sentinel behavior unchanged; FIX-08 handles its lifetime.

---

### FIX-06 — CORS allows every origin with credentials

**Severity:** Must
**Phase:** 2
**Files:** `src/sr_engine/api/app.py`

**Current behavior**

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

**Problem**

Any web page the user visits can call `http://localhost:8765` and read the response, including delete and train endpoints. The server has no auth.

**Required behavior**

- Only the desktop app's own origins and the Vite dev origin are allowed.
- Credentials are off (the app uses no cookies).

**Implementation steps**

1. Add a module constant in `app.py`:

```python
_ALLOWED_ORIGINS = [
    "http://localhost:1420",       # Vite dev server (tauri.conf.json devUrl)
    "tauri://localhost",           # Tauri v2, Linux/macOS
    "http://tauri.localhost",      # Tauri v2, Windows
    "https://tauri.localhost",     # Tauri v2, Windows (secure variant)
]
```

2. Replace the middleware arguments:

```python
allow_origins=_ALLOWED_ORIGINS,
allow_credentials=False,
```

3. Leave `allow_methods` and `allow_headers` as `["*"]`.

**Tests**

- There is no `httpx`/`TestClient` dependency, so do not add one. Verify manually with the curl command in section 8.
- Optional pure unit test: import `app` and assert `"*" not in app.user_middleware[...]`. Skip if it is brittle; the manual check is the acceptance.

**Acceptance:** the desktop app still loads; a request with `Origin: https://evil.example` gets no `Access-Control-Allow-Origin` header.

**Gotchas**

- If the packaged app cannot reach the API after this change, the real webview origin is different. Add the exact origin printed by `console.log(window.location.origin)` in the frontend devtools. Do not revert to `*`.
- `tauri://localhost` is not a valid URL scheme for `fetch` in a normal browser, but it is the Origin string Tauri sends on Linux/macOS.

---

### FIX-07 — Checkpoint loader falls back to unsafe pickle loading

**Severity:** Should
**Phase:** 3
**Files:** `src/sr_engine/models/checkpoint.py`

**Current behavior**

`load_checkpoint` (`134-170`) tries `torch.load(..., weights_only=True)`, and on any exception retries with `weights_only=False`.

**Problem**

`weights_only=False` can execute arbitrary code from a downloaded `.pt` file. Older checkpoints hit the fallback automatically.

**Required behavior**

- Only `weights_only=True` is used.
- A failure raises a clear `ValueError` telling the user to re-save the checkpoint.

**Implementation steps**

Replace the `try/except` block with:

```python
try:
    checkpoint = torch.load(path, map_location=map_location, weights_only=True)
except Exception as exc:
    raise ValueError(
        f"Checkpoint at '{path}' cannot be loaded safely (weights_only=True failed). "
        "Re-save it with a current PyTorch version."
    ) from exc
```

Remove the now-unused `import warnings` inside the block.

**Tests**

- `tests/test_checkpoint.py`:
  - Existing save/load tests must still pass. If one fails, inspect the checkpoint dict: `config` and `backend_info` must contain only primitives, lists, dicts, and tensors. Fix the save side, not the load side.
  - `test_load_rejects_unsafe_pickle` — write a file with `torch.save({"evil": SomeArbitraryClass()})` or a raw pickle payload, call `load_checkpoint`, assert `ValueError`. If creating an arbitrary class is awkward, use `pickle.dumps(SomeObject())` written to the file.

**Acceptance:** no code path calls `torch.load(..., weights_only=False)`.

**Gotchas**

- `save_checkpoint` (`93-131`) writes `config`, `backend_info`, `optimizer_state`, `ema_state_dict`. All are allowlisted by `weights_only=True`.
- This is a behavior change for very old checkpoints. That is the intended trade-off; the error message tells the user what to do.

---

### FIX-08 — SSE queues are unbounded and dropped on disconnect

**Severity:** Should
**Phase:** 2
**Files:** `src/sr_engine/api/event_manager.py`, `src/sr_engine/api/app.py`

**Current behavior**

- The queue is unbounded (FIX-05 changes it to `maxsize=1000`).
- `cleanup(job_id)` (`event_manager.py:44-50`) pops the queue.
- `event_stream` (`app.py:76-86`) calls `events.cleanup(job_id)` in `finally` when the client disconnects.

**Problem**

A frozen/backgrounded tab keeps the queue growing. After a reconnect a new empty queue is created, so events during the gap are lost.

**Required behavior**

- The queue survives a client disconnect.
- The queue is removed only after the job ends and subscribers have had time to read the `None` sentinel.
- Bounded size, newest events win (already in FIX-05).

**Implementation steps**

1. In `SSEEventManager`, add:

```python
def _schedule_drop(self, job_id: str) -> None:
    self._loop.call_later(5.0, self._drop, job_id)

def _drop(self, job_id: str) -> None:
    with self._lock:
        self._queues.pop(job_id, None)
```

2. At the end of `publish`, when the terminal sentinel is published, schedule the drop:

```python
def publish(self, job_id: str, event: dict | None) -> None:
    q = self._get_or_create(job_id)
    if self._loop is not None and self._loop.is_running():
        self._loop.call_soon_threadsafe(self._enqueue, q, event)
        if event is None:
            self._loop.call_soon_threadsafe(self._schedule_drop, job_id)
    else:
        self._enqueue(q, event)
```

3. Delete the `cleanup` method (it is no longer used). Keep `subscribe` unchanged.
4. In `app.py`'s `event_stream`, remove `events.cleanup(job_id)` from `finally`; keep the exception log:

```python
async def generate():
    try:
        async for event in events.subscribe(job_id):
            yield event
    except Exception:
        log.warning("SSE client disconnected for job %s", job_id)
```

**Tests**

- Extend `tests/test_event_manager.py`:
  - `test_reconnect_keeps_buffered_events` — publish one event, call `subscribe`, read it, call `subscribe` again on the same `job_id` and assert the queue object is the same (`mgr._get_or_create(job_id) is q`).
  - `test_terminal_event_drops_queue` — publish `None`, await a short sleep, assert the job id is gone from `mgr._queues`. Use `asyncio.sleep(6)` only if you are willing to wait; otherwise call `mgr._drop(job_id)` directly and assert it pops. Prefer the direct `_drop` test to keep the suite fast.

**Acceptance:** a client can disconnect and reconnect during a job without losing the queue.

**Gotchas**

- `_schedule_drop` must run on the loop thread. It is scheduled via `call_soon_threadsafe` from `publish`.
- The 5 s delay gives the subscriber time to read the sentinel. Do not drop immediately after enqueueing `None`.

---

### FIX-09 — Re-finalizing a dataset deletes its existing manifest on failure

**Severity:** Should
**Phase:** 3
**Files:** `src/sr_engine/data/dataset_builder.py`

**Current behavior**

`build_from_preprocessed` (`315-371`) writes `manifest.json`, validates, and on failure unlinks the manifest (lines 362-363).

**Problem**

Running finalize on an existing dataset that fails validation destroys the old manifest (the pairs list).

**Required behavior**

- A failed finalize leaves the previous `manifest.json` exactly as it was.
- If there was no previous manifest, remove the one this call wrote.

**Implementation steps**

1. Before writing, capture the old bytes:

```python
manifest_path = dataset_dir / "manifest.json"
old_manifest = manifest_path.read_bytes() if manifest_path.is_file() else None
```

2. In the failure branch, replace the `unlink()` with:

```python
if old_manifest is None:
    manifest_path.unlink(missing_ok=True)
else:
    manifest_path.write_bytes(old_manifest)
```

3. Leave `build_from_video` alone; FIX-04 guarantees its output directory is new.

**Tests**

- `tests/test_dataset_builder.py`:
  - `test_failed_finalize_restores_previous_manifest` — create a dataset with a valid manifest, corrupt one pair (e.g. wrong LR size), call `build_from_preprocessed`, assert `RuntimeError` and `manifest.json` content equals the original bytes.
  - `test_failed_finalize_removes_new_manifest` — no pre-existing manifest, force failure, assert no `manifest.json` remains.

**Acceptance:** the old manifest is byte-identical after a failed finalize.

**Gotchas**

- `validate()` reads `manifest.json` from disk, so the new manifest must be written before validation. The backup is the smallest way to restore it.
- Use `read_bytes`/`write_bytes`; do not re-serialize, or formatting changes.

---

### FIX-10 — Export endpoint calls a function that does not exist

**Severity:** Should
**Phase:** 3
**Files:** `src/sr_engine/api/routes/models.py`, `src/sr_engine/api/schemas.py`, `frontend/src/lib/api.ts`, `frontend/src/lib/api-types.ts`, `frontend/src/__mocks__/api.ts`

**Current behavior**

`routes/models.py:76-89` does `from sr_engine.models.checkpoint import export_checkpoint`, but `checkpoint.py` only defines `export_to_safetensors`, `export_to_onnx`, and `export_to_torchscript`. Every call raises `ImportError` → 500.

The frontend has `exportModel` in `lib/api.ts` but no screen calls it.

**Required behavior**

Delete the dead API surface. The CLI export (`cli/cmd_model.py`) stays.

**Implementation steps**

1. Delete the `export_model` route from `routes/models.py`.
2. Remove `ExportParams` from the `schemas.py` import in `routes/models.py`.
3. Delete the `ExportParams` class from `schemas.py` (lines 52-55).
4. Delete `exportModel` from `frontend/src/lib/api.ts` (line 66) and remove `ExportParams` from its import list (line 1).
5. Delete the `ExportParams` interface from `frontend/src/lib/api-types.ts` (line 17).
6. Delete the `exportModel` mock from `frontend/src/__mocks__/api.ts` (line 27).

**Tests**

- No new test. `uv run pytest tests/test_models_api.py -q` and `cd frontend && npm test` must pass.
- `grep -rn "export_checkpoint\|ExportParams\|exportModel" src frontend/src` must return nothing.

**Acceptance:** the grep is empty and the app imports.

**Gotchas**

- Do not implement `export_checkpoint`; the CLI already covers export, and no UI calls the route.

---

### FIX-11 — Dataset validation blocks the event loop

**Severity:** Should
**Phase:** 2
**Files:** `src/sr_engine/api/routes/training.py`

**Current behavior**

`routes/training.py:58-64`:

```python
async def validate_dataset(params: TrainParams, ws: Workspace = Depends(get_workspace)):
    ...
    report = validate(dataset_path)
```

The CPU-bound scan runs on the event loop.

**Problem**

While validation runs, the whole server is blocked: no SSE, no health check, no other requests.

**Required behavior**

The endpoint runs in FastAPI's threadpool.

**Implementation steps**

1. Change `async def validate_dataset` to `def validate_dataset`.
2. Leave the body unchanged. FastAPI supports sync endpoints with async dependencies (`get_workspace`).

**Tests**

- No new test. `uv run pytest tests/test_cli_serve.py tests/test_datasets.py -q` must pass.
- Manual check in section 8: hit `/api/health` while a large validation is running.

**Acceptance:** `/api/health` responds during validation.

**Gotchas**

- Do not use `run_in_executor` here; the sync endpoint is simpler and does the same thing.

---

### FIX-12 — Dataset health decodes every image twice

**Severity:** Should
**Phase:** 3
**Files:** `src/sr_engine/data/dataset_health.py`

**Current behavior**

`check_dataset_health` (`263-420`) reads every HR image (Phase 1, lines 313-330) and every LR image (Phase 2, lines 337-350), then calls `find_unreadable_images(dataset_dir, ...)` at line 417, which decodes all of them again.

**Problem**

On large datasets this roughly doubles health-check time.

**Required behavior**

Collect unreadable files during the existing loops; do not scan again.

**Implementation steps**

1. Before Phase 1, add `unreadable: list[str] = []`.
2. In the HR loop, replace `if img is None: continue` with:

```python
if img is None:
    unreadable.append(f"HR/{path.name}")
    continue
```

3. In the LR loop, do the same with `f"LR/{path.name}"`.
4. Replace the return value `"unreadable": find_unreadable_images(dataset_dir, reporter=reporter)` with `"unreadable": unreadable`.
5. Do not delete `find_unreadable_images`; `workers.py:235` still uses it for the pre-training integrity scan.

**Tests**

- `tests/test_dataset_health.py`:
  - Existing `test_unreadable` expectations must still pass.
  - Add `test_health_reports_unreadable_without_second_scan` — create a dataset with one corrupt HR file, call `check_dataset_health`, assert the corrupt file is in `report["unreadable"]`. Optionally monkeypatch `find_unreadable_images` to raise and assert the health check still succeeds (proves it is not called).

**Acceptance:** the health check decodes each image once.

**Gotchas**

- `check_dataset_health` only scans flat `HR/` and `LR/` directories. `find_unreadable_images` follows manifest paths, which may be nested. Datasets produced by this app are flat; add a `shortcut:` comment if nested datasets are ever supported.
- Keep the progress reporter calls; only the second scan is removed.

---

### FIX-13 — ffmpeg progress rescans the output folder every 0.5 s

**Severity:** Should
**Phase:** 3
**Files:** `src/sr_engine/data/ffmpeg_extractor.py`

**Current behavior**

`_poll_progress` (`236-246`) runs `len(list(out_dir.glob("*.png")))` every 0.5 s for the whole extraction. Line 270 does the same once more.

**Problem**

Cost grows with the number of frames already written; long videos spend real time counting files.

**Required behavior**

Cheaper scan, less often.

**Implementation steps**

1. Add `import os` at the top of the file.
2. Replace the poll body:

```python
def _poll_progress() -> None:
    nonlocal last_count
    while not stop_polling.is_set() and proc.poll() is None:
        with os.scandir(out_dir) as entries:
            count = sum(1 for e in entries if e.name.endswith(".png"))
        delta = count - last_count
        if delta > 0:
            reporter.update(delta)
            last_count = count
        stop_polling.wait(2.0)
```

3. Leave line 270's single post-run check as-is (it runs once).

**Tests**

- `tests/test_ffmpeg_extractor.py`: existing progress tests must pass. If a test asserts the 0.5 s cadence, update it to the new behavior; the exact interval is not a contract.

**Acceptance:** progress still updates during extraction and the suite passes.

**Gotchas**

- `os.scandir` must be closed; use the `with` form.
- Progress is approximate; that is fine for a progress bar.

---

### FIX-14 — `Image.MAX_IMAGE_PIXELS` race

**Severity:** Should
**Phase:** 3
**Files:** `src/sr_engine/data/dataset_validator.py`

**Current behavior**

`_image_size` (`33-48`) saves the global, sets it to `None`, and restores it in `finally`. The API runs validation in threads (`run_dataset_validate`) and, after FIX-11, in the threadpool.

**Problem**

Two validations interleave and restore the wrong value, or leave the limit at `None`, disabling decompression-bomb protection.

**Required behavior**

The get/set/restore is serialized.

**Implementation steps**

1. Add `import threading` and a module-level lock:

```python
_PIL_LOCK = threading.Lock()
```

2. Wrap the body of `_image_size`:

```python
def _image_size(path: Path) -> Optional[tuple[int, int]]:
    with _PIL_LOCK:
        max_pixels = Image.MAX_IMAGE_PIXELS
        Image.MAX_IMAGE_PIXELS = None
        try:
            with Image.open(path) as img:
                return img.size
        except Exception:
            return None
        finally:
            Image.MAX_IMAGE_PIXELS = max_pixels
```

**Tests**

- `tests/test_dataset_validator.py`: existing tests pass.
- Optional: a two-thread test that calls `_image_size` on the same file and asserts `Image.MAX_IMAGE_PIXELS` is restored. Keep it simple; the lock is the guarantee.

**Acceptance:** no test observes `Image.MAX_IMAGE_PIXELS is None` after `validate()` returns.

**Gotchas**

- The lock only covers header reads, which are fast; it does not serialize the whole validation.
- Do not set the global once at import; that would disable the protection for the whole process.

---

### FIX-15 — Job records are never cleaned up

**Severity:** Should
**Phase:** 3
**Files:** `src/sr_engine/api/task_manager.py`

**Current behavior**

`cleanup_old()` (`115-120`) exists but has no callers. `_tasks` keeps every job with params and results for the life of the process.

**Problem**

In a long desktop session the list grows without bound; `/api/jobs` returns more every time.

**Required behavior**

Old terminal jobs are dropped automatically.

**Implementation steps**

1. At the start of `create_job`, before acquiring the lock:

```python
self.cleanup_old()
```

2. Do not change `cleanup_old`; it already only removes records older than 24 hours. It is safe to call on every job creation (the dict is small).

**Tests**

- Optional. Add `tests/test_task_manager.py`:
  - `test_create_job_drops_old_records` — insert a `TaskRecord` with `created_at = time.time() - 25 * 3600`, call `create_job`, assert the old id is gone.

**Acceptance:** the old record is gone after a new job is created.

**Gotchas**

- `cleanup_old` acquires `self._lock`; call it before the `with self._lock` in `create_job` to avoid re-entering a non-reentrant lock.

---

### FIX-16 — Two identical directory scanners

**Severity:** Nice
**Phase:** 4
**Files:** `src/sr_engine/data/image_files.py`

**Current behavior**

`list_images` (`38-53`) and `scan_image_paths` (`55-68`) return the same sorted list. Only `scan_image_paths` uses `os.scandir`.

**Required behavior**

One implementation.

**Implementation steps**

Replace the body of `list_images` with:

```python
def list_images(directory: Path) -> list[Path]:
    """Return all supported image files in *directory*, naturally sorted.

    Delegates to :func:`scan_image_paths`, which uses ``os.scandir``.
    """
    return scan_image_paths(directory)
```

Keep `scan_image_paths` unchanged. Do not rename either function; many callers use `list_images`.

**Tests**

- `tests/test_image_files.py` already covers `list_images`; it must pass unchanged.

**Acceptance:** the suite passes and `list_images` has no duplicate scan logic.

---

### FIX-17 — Unused `JobList` schema

**Severity:** Nice
**Phase:** 4
**Files:** `src/sr_engine/api/schemas.py`

**Current behavior**

`JobList` (`273-274`) is defined and never imported or used.

**Implementation steps**

1. Delete the class:

```python
class JobList(BaseModel):
    jobs: list[JobStatus]
```

2. Keep `JobAccepted`; it is used by the frontend types and may be used by routes in the future. (If you want to be strict, grep first; the audit found it unused in Python but the frontend mirrors it.)

**Tests**

- `uv run pytest tests/ -q` and `uv run ruff check src/` must pass.

**Acceptance:** `grep -rn "JobList" src tests` returns nothing.

---

### FIX-18 — `serve_dataset_image` trusts manifest paths

**Severity:** Nice
**Phase:** 1
**Files:** `src/sr_engine/api/routes/datasets.py`

**Current behavior**

`serve_dataset_image` (`198-239`) builds `full_path = (dataset_path / rel_path).resolve()` from the manifest, then checks `startswith(ws.path)`.

**Problem**

A hand-edited manifest can point at `../../...`; `startswith` misses sibling-prefix paths, so files outside the workspace can be served.

**Required behavior**

The served file must be inside the dataset directory and inside the workspace.

**Implementation steps**

1. In the manifest branch, after `full_path = (dataset_path / rel_path).resolve()`:

```python
if not full_path.is_relative_to(dataset_path.resolve()):
    raise HTTPException(403, "Image path escapes the dataset")
```

2. In the fallback branch, after `full_path = files[index].resolve()`, the same check is already true (it comes from `list_images`); keep it for uniformity.
3. Replace the final `startswith` check (line 238) with:

```python
if not full_path.is_relative_to(ws.path.resolve()):
    raise HTTPException(403, "Path outside workspace")
```

**Tests**

- `tests/test_datasets_api.py`:
  - `test_serve_image_rejects_manifest_escape` — write a manifest with `{"hr": "../../secret.png", "lr": "../../secret.png"}`, create `secret.png` outside the dataset, call the route, assert `HTTPException` 403 and no file content is returned.

**Acceptance:** the traversal manifest returns 403.

**Gotchas**

- `dataset_path` is `ws.path / "datasets" / dataset_name`; it may not be resolved. Use `dataset_path.resolve()` in the check.
- The route is sync-safe as-is; do not change its signature.

---

## 7. Test matrix

| Test file | New tests | Proves |
|---|---|---|
| `tests/test_workspace.py` | traversal for create/get/delete instance; `delete_dataset` traversal | FIX-01 |
| `tests/test_datasets_api.py` (new, or extend `test_datasets.py`) | delete route 400; sibling prefix; serve image escape | FIX-01, FIX-18 |
| `tests/test_dataset_health.py` | prune rejects `..`/absolute/manifest escape | FIX-02 |
| `tests/test_dataset_merge.py` | default keeps sources; opt-in deletes | FIX-03 |
| `tests/test_dataset_builder.py` | existing non-empty out refused; failed finalize restores manifest | FIX-04, FIX-09 |
| `tests/test_event_manager.py` (new) | thread publish; bounded queue; reconnect keeps queue | FIX-05, FIX-08 |
| `tests/test_checkpoint.py` | unsafe pickle rejected; normal load works | FIX-07 |
| `tests/test_dataset_health.py` | unreadable collected without second scan | FIX-12 |
| `tests/test_ffmpeg_extractor.py` | existing progress test still passes | FIX-13 |
| `tests/test_dataset_validator.py` | limit restored | FIX-14 |
| `tests/test_task_manager.py` (new, optional) | old record dropped on `create_job` | FIX-15 |
| `tests/test_image_files.py` | existing `list_images` tests | FIX-16 |

If a test file does not exist, create it following the style of `tests/test_models_api.py` (direct function calls, explicit `ws`, `@pytest.mark.anyio` for async).

---

## 8. Verification

Run after each phase:

```bash
uv run pytest tests/ -m "not gpu and not slow and not network" -q
uv run ruff check src/
cd frontend && npm test && npm run build && cd ..
```

Manual smoke tests (start the server with `uv run sre serve` or the Tauri app):

1. **Traversal**
   ```bash
   curl -i -X DELETE http://127.0.0.1:8765/api/datasets/%2e%2e
   # expect 400; workspace still exists
   curl -i -X DELETE http://127.0.0.1:8765/api/models/instances/..%2F..
   # expect 400
   ```
2. **Prune**
   ```bash
   curl -i -X POST http://127.0.0.1:8765/api/datasets/prune \
     -H 'Content-Type: application/json' \
     -d '{"path":"<ws>/datasets/<ds>","files":["../../victim.txt"]}'
   # expect the job to fail with "Invalid prune path"; victim.txt still exists
   ```
3. **Merge default** — merge two datasets in the UI with the toggle on (default); both sources still exist.
4. **Build** — point `out` at an existing non-empty folder; the job fails before ffmpeg starts and the folder is untouched.
5. **SSE** — start a training run; step events arrive continuously. Open a second tab and hit `/api/health` while validation runs; it responds.
6. **CORS**
   ```bash
   curl -i -H 'Origin: https://evil.example' http://127.0.0.1:8765/api/health
   # expect no Access-Control-Allow-Origin header
   ```
7. **Checkpoint** — import a downloaded `.pt`; it either loads or fails with the “cannot be loaded safely” message.
8. **Export** — `grep -rn "export_checkpoint\|ExportParams\|exportModel" src frontend/src` returns nothing.

---

## 9. Definition of done

- All four commits are on `fix/audit-hardening`.
- `uv run pytest tests/ -m "not gpu and not slow and not network" -q` passes.
- `uv run ruff check src/` passes.
- `cd frontend && npm test && npm run build` passes.
- Every destructive-fix test asserts the victim still exists.
- No new dependencies in `pyproject.toml` or `frontend/package.json`.
- No changes under `src-tauri/`.
- The manual smoke tests in section 8 pass.

---

## 10. Non-goals

- Token/session auth for the API. CORS + localhost binding is the agreed boundary for this pass.
- Rewriting the SSE transport (WebSocket, Redis, etc.).
- Caching dataset validation or metrics.
- Hardening the Rust env installer. No user-controlled input reaches a shell there.
- Changing the CLI.
- Adding `httpx`/`TestClient` to the dev dependencies.
- Refactoring `Workspace` beyond the name validation and `delete_dataset`.

---

## 11. Decision log

| Decision | Reason |
|---|---|
| Reject the whole prune request on one bad path | No partial deletion on a bad request; easier to reason about than skipping silently. |
| Default `keep_sources=True` | Merge should not destroy originals; deletion is opt-in. |
| Refuse an existing non-empty build output | The only safe way to keep the existing `rmtree` cleanup. |
| Delete the export API instead of implementing it | No UI caller; the CLI already exports. |
| CORS allowlist instead of a token | Smallest change that closes the “any website can drive the API” hole. |
| `call_soon_threadsafe` + bounded queue instead of a new bus | Fixes the real bug with the least new code. |
| 5 s delay before dropping an SSE queue | Gives subscribers time to read the `None` sentinel. |
| `weights_only=True` only | Security beats backward compatibility for old checkpoints. |

---

## 12. Known risks

- Changing `keep_sources` to `True` changes merge UX. Confirm the toggle still reads correctly (it does: “Keep source datasets”).
- The CORS allowlist may need the exact Tauri origin on a platform you cannot test. If the app cannot connect, log `window.location.origin` and add it; do not revert to `*`.
- `weights_only=True` may reject a checkpoint produced by an old version. That is the intended trade-off; the error message tells the user to re-save.
- FIX-12 assumes flat `HR/`/`LR/` datasets, which is what this app produces. If nested datasets are ever supported, restore a manifest-aware scan.
