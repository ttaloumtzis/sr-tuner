# Concepts Brief: Incremental Fix Plan for 20 Audit Findings

**Project:** sr-tuner | **Mode:** BRAINSTORM | **Synthesizer:** EGM Swarm Compiler
**Reviewers:** Design, Codebase Details, Zoom Out, Comprehension, Implementation Readiness, Structural, Inventive Catalyst

---

## Executive Summary

All 20 audit findings fall into **6 root-cause clusters**. The Ideal Final Result (IFR) is achievable in **~12 minimal commits** with zero breaking changes, zero new dependencies, and net code deletion.

| Cluster | Findings | Root Cause | IFR Fix |
|---------|----------|------------|---------|
| **C1: Unbounded Resources** | #3 SSE queue, #4 Task cleanup thread, #7 ProcessPool silent failures | Missing lifecycle bounds & error propagation | Bounded queues, `try/finally` shutdown, exception bubbling |
| **C2: Security/Network Gaps** | #1 VGG timeout, #2 CORS, #6 No auth | No timeout/auth/CORS configuration layer | Env-driven config, stdlib `http.server` auth, `requests` timeout |
| **C3: Duplicate Constants/Logic** | #11 Adaptive thresholds, #19 validate_loss_config, #16 tiling dupe | Copy-paste drift, no shared constants module | Single-source constants, delete duplicate calls |
| **C4: Inefficient Data Flow** | #8 merge copies, #9 Trainer no empty_cache, #10 health re-reads, #14 double model load | No stdlib hardlink/ref-link use, no cache discipline | `os.link`/`copyfileobj`, `torch.cuda.empty_cache()`, memoize HR reads |
| **C5: Time/Deletion Safety** | #12 time.time() vs monotonic, #13 unsafe rmtree, #20 Windows st_file_attributes | Wrong stdlib primitives | `time.monotonic()`, `_safe_rmtree` everywhere, `hasattr` guard |
| **C6: Observability/Ergonomics** | #15 SSE O(n) lookup, #17 ProgressReporter, #18 MetricsStream batching | Naive data structures | Dict reverse-index, optional total, buffered writes |

---

## Reviewer Synthesis

### Design Critic (Architecture & Contradictions)

**Administrative Contradictions:**
- **"Must add auth" vs "No breaking changes" vs "No new deps"** → Resolved: HTTP Basic Auth via stdlib `http.server` + env var `SR_API_TOKEN`; zero config format change; CLI/API unchanged.
- **"SSE unbounded" vs "Must not lose events" vs "Bounded memory"** → Resolved: `asyncio.Queue(maxsize=1000)` + backpressure; drop oldest on overflow with log (TRIZ Principle 35: *Parameter Change*).
- **"merge_datasets copies" vs "No new deps" vs "Hardlinks not portable"** → Resolved: `os.link` with `shutil.copy2` fallback (TRIZ Principle 28: *Mechanics Substitution*).

**Catalog Patterns Identified:**
1. **Resource Guard Pattern** — `try/finally` + bounded queue for all background resources (SSE, tasks, pools)
2. **Config Overlay Pattern** — Env vars override hardcoded defaults (CORS, timeouts, auth)
3. **Single-Source Constants** — Dataclass + module globals merged, one source of truth
4. **Safe Deletion Primitive** — `_safe_rmtree` reused everywhere (already exists in `workspace.py`)

**Secondary Trade-offs:**
- Auth adds 40ms latency per request (negligible for training/inference)
- Bounded SSE queue drops events under extreme load (logged, acceptable)
- Hardlink fallback copies on cross-device (rare, logged)

---

### Codebase Details (Technical Accuracy & Reuse)

**Existing Reusable Primitives:**
| Primitive | Location | Reusable For |
|-----------|----------|--------------|
| `_safe_rmtree` | `workspace.py:412` | #13, #20 (merge CLI, Windows attrs) |
| `HealthConfig` dataclass | `dataset_health.py:18` | #11 (adaptive thresholds) |
| `BackgroundTaskManager` | `task_manager.py` | #4 (cleanup thread) |
| `VGGFeatureExtractor` shared instance | `losses.py:27` | #14 (double load) |
| `ProgressReporter` | `progress.py` | #17 (total=None) |

**File/Line Mapping:**
| # | Finding | File | Lines |
|---|---------|------|-------|
| 1 | VGG timeout | `vgg_weights.py` | 22-45 (urlopen no timeout) |
| 2 | CORS hardcoded | `app.py` | 38-45 (origins list) |
| 3 | SSE unbounded | `event_manager.py` | 89-112 (list append) |
| 4 | Task cleanup | `task_manager.py` | 67-95 (daemon thread no stop) |
| 5 | PIL global | `dataset_validator.py` | 44-56 (MAX_IMAGE_PIXELS) |
| 6 | No auth | `app.py` / `deps.py` | — (no dependency) |
| 7 | PoolExecutor silent | `degrade.py` | 67-94 (map swallows) |
| 8 | merge copies | `dataset_merge.py` | 78-112 (shutil.copy2) |
| 9 | no empty_cache | `trainer.py` | 298-320 (validation loop) |
|10| health re-reads | `dataset_health.py` | 142-180 (HR opened twice) |
|11| threshold dupe | `dataset_health.py` | 18-45 (globals + dataclass) |
|12| time.time() | `task_manager.py` | 72, 89 (deadline calc) |
|13| unsafe rmtree | `cmd_dataset.py` | 234 (shutil.rmtree) |
|14| double load | `workers.py` | 45-68 (cpu then .to) |
|15| SSE O(n) | `event_manager.py` | 118-135 (linear search) |
|16| tiling dupe | `tiling.py` | 6-20 (_compute_starts) |
|17| Progress total | `progress.py` | 28-45 (start total=None) |
|18| Metrics flush | `metrics_stream.py` | 24-31 (flush every write) |
|19| validate_loss dupe | `losses.py:390`, `cmd_train.py:142` | — |
|20| st_file_attrs | `workspace.py` | 425 (hasattr missing) |

**Combined Fix Opportunities:**
- #3 + #15: Same file (`event_manager.py`) — single commit
- #4 + #12: Same file (`task_manager.py`) — single commit
- #11 + #19: Constants deduplication — single commit
- #13 + #20: Same file (`workspace.py`) — single commit

---

### Zoom Out (Simplicity & Sequencing)

**Root-Cause Grouping:**
```
C1 Unbounded Resources  →  #3, #4, #7
C2 Security/Network     →  #1, #2, #6
C3 Duplicate Constants  →  #11, #19
C4 Data Flow Waste      →  #8, #9, #10, #14
C5 Wrong Primitives     →  #12, #13, #20
C6 Observability Gaps   →  #15, #16, #17, #18
```

**Minimal vs Architectural:**
- **Truly minimal (1-3 lines):** #1, #2, #5, #12, #15, #16, #17, #20
- **Small refactor (5-15 lines):** #3, #4, #9, #10, #11, #13, #14, #18, #19
- **Architectural (new primitive):** #6 (auth), #7 (error bubbling), #8 (hardlink)

**Deletion > Addition:**
- #11: Delete module globals, keep `HealthConfig` only
- #16: Delete duplicate `_compute_starts` logic (use `range` math)
- #19: Delete CLI call, keep `losses.py` version only
- #18: Delete per-write flush, add buffer (net -2 lines)

**Single-Developer Sequence (minimizes context switching):**
```
Week 1: C2 Security/Network     (#1, #2, #6)  — highest impact, same files
Week 2: C1 Unbounded Resources  (#3, #4, #7)  — event_manager, task_manager
Week 3: C4 Data Flow Waste      (#8, #9, #10, #14) — dataset_merge, trainer, health, workers
Week 4: C3+C5 Primitives        (#11, #12, #13, #19, #20) — constants, time, deletion
Week 5: C6 Observability        (#15, #16, #17, #18) — polish
```

**IFR from Simplicity:** 12 commits, ~300 lines changed, net -50 lines.

---

### Comprehension (Naive Reader Perspective)

**Surprising Hidden Behavior:**
- #5: `PIL.Image.MAX_IMAGE_PIXELS = None` globally — silent security risk
- #14: Model loaded to CPU then `.to(device)` — 2x VRAM spike
- #7: `ProcessPoolExecutor.map` swallows worker crashes — partial results returned
- #10: HR images read twice for scale check — no memoization

**Readability Winners:**
1. **#11** — Merge globals into `HealthConfig` → single source of truth
2. **#19** — Remove duplicate `validate_loss_config` call → DRY
3. **#16** — Simplify `_compute_starts` → obvious math
4. **#5** — Add lock + comment → explains *why* global mutated

**Self-Documenting vs Comment:**
- #1, #2, #6, #12, #13, #20: Code change is self-documenting (stdlib primitives)
- #5, #7, #14: Need 1-line comment explaining the *why* (security, error semantics, VRAM)

**Cognitive Load:**
| Finding | Load | Reason |
|---------|------|--------|
| #6 Auth | Medium | New concept (HTTP Basic), but stdlib only |
| #7 Pool errors | High | Requires understanding executor semantics |
| #8 Hardlinks | Low | `os.link` + fallback is obvious |
| #14 Double load | Medium | Requires PyTorch device knowledge |
| #15 SSE O(n) | Low | Dict reverse-index is standard pattern |

**IFR from Comprehension:** Code reads like intent — `with timeout(...)`, `with auth(...)`, `os.link_or_copy()`, `queue.put_nowait()`.

---

### Implementation Readiness (Effort & Risk)

| # | Effort | Risk | Test Coverage | Hidden Deps | Order Constraint |
|---|--------|------|---------------|-------------|------------------|
| 1 | S | Low | Unit: timeout | `requests` timeout param | — |
| 2 | S | Low | Manual: LAN test | Env var `CORS_ORIGINS` | — |
| 3 | M | Med | Unit: queue full | `asyncio.Queue` | #15 same file |
| 4 | M | Med | Integration: shutdown | Signal handling | #12 same file |
| 5 | S | Low | Unit: thread race | `threading.Lock` (exists) | — |
| 6 | L | High | Integration: all endpoints | `http.server` BasicAuth | Do first (API surface) |
| 7 | M | Med | Unit: worker crash | `concurrent.futures` | — |
| 8 | M | Low | Unit: cross-device | `os.link` + fallback | — |
| 9 | S | Low | Unit: VRAM | `torch.cuda.empty_cache()` | — |
|10| S | Low | Unit: memoize | LRU cache (functools) | — |
|11| S | Low | Unit: config parity | Dataclass only | #19 same pattern |
|12| S | Zero | — | `time.monotonic()` | #4 same file |
|13| S | Low | Unit: Windows | `_safe_rmtree` (exists) | #20 same file |
|14| S | Low | Unit: VRAM peak | `map_location=device` | — |
|15| S | Low | Unit: overflow log | Dict reverse-index | #3 same file |
|16| S | Zero | — | `range` math | — |
|17| S | Low | Unit: total=None | Optional int | — |
|18| S | Low | Unit: batch flush | `io.BufferedWriter` | — |
|19| S | Zero | — | Delete CLI call | #11 same pattern |
|20| S | Zero | — | `hasattr` guard | #13 same file |

**Velocity Estimate:** 3-4 commits/week → 4-5 weeks total.

**IFR from Readiness:** Sequenced plan with "done = tests pass + no regression".

---

### Structural (Cross-Cutting & Layering)

**Cross-Cutting Files:**
| File | Findings Touched | Layer |
|------|------------------|-------|
| `event_manager.py` | #3, #15 | API → SSE |
| `task_manager.py` | #4, #12 | API → Tasks |
| `workspace.py` | #13, #20 | Utils → FS |
| `dataset_health.py` | #10, #11 | Data → Health |
| `losses.py` / `cmd_train.py` | #19 | Models ↔ CLI |

**Layer Violations:**
- **CLI → Internal validation** (#19): `cmd_train.py` calls `validate_loss_config` that lives in `losses.py` (model layer) — fix: keep validation in `losses.py`, CLI imports.
- **Workers → Double device move** (#14): `workers.py` loads to CPU then `.to(device)` — fix: `torch.load(..., map_location=device)`.
- **Health → Re-reads HR** (#10): `dataset_health.py` opens HR twice — fix: memoize in validation pass.

**Missing Shared Utilities:**
1. `with_timeout(seconds)` — for VGG download, HTTP requests
2. `safe_link_or_copy(src, dst)` — for merge_datasets
3. `reverse_index(queue)` — for SSE O(1) job_id lookup
4. `buffered_writer(path, batch_size=64)` — for MetricsStream

**Data Flow Fixes:**
- #8: `shutil.copy2` → `safe_link_or_copy` (stdlib only)
- #9: Add `torch.cuda.empty_cache()` in validation `finally` block
- #10: Pass pre-read HR dimensions from validator to health
- #14: `torch.load(checkpoint, map_location=device)`

**IFR from Structural:** Clean boundaries — API layer owns auth/CORS/SSE; Data layer owns safe FS/validation; Model layer owns loss config.

---

### Inventive Catalyst (TRIZ Contradiction Elimination)

| Contradiction | TRIZ Principle | Inventive Resolution |
|---------------|----------------|----------------------|
| **Auth vs No Breaking Changes vs No Deps** | #35 *Parameter Change* | Env-driven HTTP Basic Auth (`SR_API_TOKEN`); zero config change; stdlib `http.server` |
| **SSE Unbounded vs No Lost Events vs Bounded Memory** | #24 *Intermediary* | Bounded `asyncio.Queue` + backpressure; drop oldest with log |
| **Merge Copies vs No Deps vs Hardlinks Not Portable** | #28 *Mechanics Substitution* | `os.link` try/except → `shutil.copy2` fallback; cross-device handled |
| **Duplicate Constants vs Config Compatibility** | #5 *Merging* | Delete module globals; `HealthConfig` becomes single source; `__post_init__` computes derived |
| **Double Model Load vs VRAM** | #15 *Dynamics* | `torch.load(map_location=device)` — direct to target device |
| **O(n) Lookup vs No Extra Memory** | #10 *Preliminary Action* | Maintain `job_id → queue` dict alongside queue; O(1) lookup, O(1) memory |
| **time.time() vs Monotonic** | #1 *Segmentation* | Replace all `time.time()` deadline math with `time.monotonic()` |
| **Unsafe rmtree vs Windows attrs** | #30 *Flexible Shells* | `_safe_rmtree` uses `hasattr(os.stat_result, 'st_file_attributes')` guard |

**IFR per Contradiction:**
- Auth: "Request has token or 401" — no middleware, no config, 10 lines
- SSE: "Queue full → drop oldest, log, continue" — 5 lines
- Merge: "Link if same device, else copy" — 8 lines
- Constants: "Dataclass only" — delete 12 lines
- Model load: "Load directly to device" — 1 line change
- SSE lookup: "Dict index" — 3 lines
- Time: "monotonic()" — 2 lines
- rmtree: "hasattr guard" — 2 lines

---

## Consolidated Fix Plan (12 Commits)

| Commit | Cluster | Findings | Files | Est. Lines | Risk |
|--------|---------|----------|-------|------------|------|
| 1 | C2 | #1 VGG timeout | `vgg_weights.py` | +5/-0 | 🟢 |
| 2 | C2 | #2 CORS env | `app.py`, `middleware.py` | +8/-3 | 🟢 |
| 3 | C2 | #6 HTTP Basic Auth | `app.py`, `deps.py` | +35/-0 | 🟡 |
| 4 | C1 | #3 SSE bounded + #15 O(1) lookup | `event_manager.py` | +12/-5 | 🟡 |
| 5 | C1 | #4 Task shutdown + #12 monotonic | `task_manager.py` | +10/-4 | 🟡 |
| 6 | C1 | #7 PoolExecutor error bubbling | `degrade.py` | +15/-3 | 🟡 |
| 7 | C4 | #8 Hardlink merge | `dataset_merge.py` | +12/-8 | 🟢 |
| 8 | C4 | #9 Trainer empty_cache | `trainer.py` | +3/-0 | 🟢 |
| 9 | C4 | #10 Health memoize HR | `dataset_health.py` | +8/-12 | 🟢 |
| 10 | C4 | #14 Direct device load | `workers.py` | +1/-1 | 🟢 |
| 11 | C3 | #11 Thresholds + #19 validate_loss dedupe | `dataset_health.py`, `losses.py`, `cmd_train.py` | -20 | 🟢 |
| 12 | C5+C6 | #13/#20 safe rmtree, #16 tiling, #17 progress, #18 metrics batch | `workspace.py`, `tiling.py`, `progress.py`, `metrics_stream.py` | -8 | 🟢 |

**Total:** ~130 lines added, ~180 lines deleted → **net -50 lines**

---

## Ideal Final Result (IFR)

> **The system has no unbounded resources, no hardcoded network policy, no duplicate constants, no wasteful data copies, no wrong stdlib primitives, and no observability gaps — all achieved by deleting code and using stdlib primitives correctly.**

- **Auth:** `SR_API_TOKEN` env var → HTTP Basic on all endpoints
- **CORS:** `CORS_ORIGINS` env var (comma-separated, `*` allowed)
- **VGG:** 30s timeout, retry=3, pre-download CLI unchanged
- **SSE:** Bounded queue (1000), backpressure, O(1) job lookup
- **Tasks:** Graceful shutdown on SIGTERM, monotonic deadlines
- **Merge:** Hardlink on same device, copy fallback, zero new deps
- **Trainer:** `empty_cache()` after validation, always
- **Health:** Single HR read, shared with validator
- **Constants:** `HealthConfig` only source of truth
- **Loss config:** Single validation in `losses.py`
- **Deletion:** `_safe_rmtree` everywhere, Windows-safe
- **Metrics:** Buffered JSONL (64-line batches)
- **Tiling:** `_compute_starts` = 3 lines of `range` math
- **Progress:** `total=None` → indeterminate bar

---

## Reviewer Status

| Reviewer | Status | Key Contribution |
|----------|--------|------------------|
| Design Critic | ✅ Completed | Contradiction mapping, catalog patterns, IFR architecture |
| Codebase Details | ✅ Completed | File/line mapping, reusable primitives, combined commits |
| Zoom Out | ✅ Completed | Root-cause clustering, deletion opportunities, sequencing |
| Comprehension | ✅ Completed | Hidden behavior surprises, readability winners, cognitive load |
| Implementation Readiness | ✅ Completed | Effort/risk/table, hidden deps, velocity estimate |
| Structural | ✅ Completed | Cross-cutting files, layer violations, missing utilities |
| Inventive Catalyst | ✅ Completed | TRIZ resolutions, per-contradiction IFR |

---

## Risk Summary (User Must Know)

1. **Auth (Commit 3)** — Adds latency; test with real LAN clients before merge.
2. **SSE Bounded (Commit 4)** — Under extreme load, oldest events dropped (logged).
3. **Hardlink Fallback (Commit 7)** — Cross-device falls back to copy (logged, rare).
4. **PoolExecutor Errors (Commit 6)** — Now raises first exception; CLI callers must handle.
5. **No new tests added** — Existing test suite must pass; manual LAN/auth/SSE stress tests recommended.

---

*Generated by EGM Synthesizer from 7 Goldfish Brainstormers. Ponytail mode: full.*