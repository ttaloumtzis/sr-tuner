# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**sr-engine** — Super-resolution engine for training and running deep learning models on images/video. Supports NVIDIA (CUDA) and AMD (ROCm) GPUs, unified CLI, FastAPI REST API, Tauri desktop GUI, model versioning, configurable degradation pipelines.

**Stack:** Python 3.11/3.12 + uv, FastAPI, PyTorch, React 18 + TypeScript + Zustand, Tauri 2 (Rust), Click CLI.

---

## Commands

### Python Backend

```bash
# Build environment (CPU/CUDA/ROCm)
./envs/build.sh --backend cpu       # Linux/macOS
.\envs\build.ps1 -Backend cpu       # Windows

# Run tests
uv run pytest tests/                # All tests
uv run pytest tests/ -m "unit"      # Fast unit tests only
uv run pytest tests/ -m "cli"       # CLI integration tests
uv run pytest tests/ -m "gpu"       # GPU tests (skipped if no GPU)
uv run pytest tests/ -k "test_tiling"  # By name pattern
uv run pytest tests/ --cov=src/sr_engine  # With coverage

# Lint / format
uv run ruff check src/ tests/
uv run ruff format --check src/ tests/
uv run ruff check --fix src/ tests/

# CLI usage (after build)
srengine dataset build --input video.mp4 --out ./datasets/my_set
srengine train run --model rrdb_esrgan --dataset ./datasets/my_set
srengine infer run --model checkpoints/model.pth --input input.png --output output.png
srengine serve start                # FastAPI on :8765 (required by GUI)
```

### Frontend (React + TypeScript)

```bash
cd frontend
npm install                         # Install deps
npm run dev                         # Vite dev server on :1420 (proxies /api to :8765)
npm run build                       # Production build → frontend/dist/
npm run typecheck                   # tsc --noEmit
npm run test                        # Vitest watch mode
npm run test:run                    # Vitest single run
```

### Desktop App (Tauri)

```bash
# Build frontend + Tauri
./scripts/build.sh                  # Linux/macOS
.\scripts\build.ps1                 # Windows

# Dev mode (hot reload)
./scripts/build.sh dev

# Build sidecar (Python backend binary)
./scripts/build.sh sidecar cuda     # or cpu, rocm

# Clean
./scripts/build.sh clean
./scripts/build.sh deep-clean       # Also wipes Cargo target/
```

### Run Built App

```bash
# Linux AppImage
chmod +x src-tauri/target/release/bundle/appimage/SR\ Tuner_0.1.0_amd64.AppImage
./src-tauri/target/release/bundle/appimage/SR\ Tuner_0.1.0_amd64.AppImage

# Linux .deb
sudo dpkg -i src-tauri/target/release/bundle/deb/SR\ Tuner_0.1.0_amd64.deb
sr-tuner
```

---

## Architecture

### Layered Module Design (strict one-directional deps)

```
Desktop GUI (frontend/)          → React 18 + TypeScript + Zustand
Tauri Shell (src-tauri/)         → Rust process manager, spawns Python server
HTTP API Layer (api/)            → FastAPI + Uvicorn, Pydantic, SSE, background workers
CLI Layer (cli/)                 → Click command tree
Config Layer (utils/config.py)   → 4-level YAML merge (builtin → workspace → file → CLI)
Workspace Layer (workspace.py)   → Auto-discovery, project/model/dataset CRUD
Data Pipeline (data/)            → Video extract, degradation, dataset build/validate
Engine Layer (engine/)           → Trainer, inference, tiling, metrics
Models Layer (models/)           → Registry (decorator), architectures, checkpoint I/O, losses
Device Layer (device/)           → CUDA/ROCm detection, dtype selection, flash-attn
```

### Key Data Flows

**Training:** CLI → Config (merge) → Workspace (resolve paths) → Data (PairedImageFolderDataset) → Models (registry.build_model) → Engine (Trainer with callbacks) → MetricsStream/JSONL

**Dataset Building:** Video → video_extract.py → frames → degrade.py (blur, noise, downscale, JPEG) → HR/LR pairs + manifest.json → dataset_validator.py

**Inference:** Input image/video → inference.py → (optional tiling.py for VRAM safety) → model forward → output

**REST API:** FastAPI routes → sync (immediate response) or async (spawn worker → job_id → SSE events) → GET /api/events?job_id= for progress

**GUI:** React tabs → Zustand stores (9 stores) → lib/api.ts (fetch) → REST API → SSE hooks (useTrainingSSE, useDatasetSSE) → stores updated live

---

## Project Structure

```
src/sr_engine/
├── cli/                    # Click commands (main.py, cmd_train.py, cmd_infer.py, cmd_dataset.py, cmd_model.py, cmd_env.py, cmd_serve.py, workspace_commands.py, helpers.py)
├── api/                    # FastAPI server (app.py, schemas.py, deps.py, task_manager.py, event_manager.py, callbacks.py, progress.py, workers.py, routes/)
├── data/                   # Dataset pipeline (datasets.py, dataset_builder.py, dataset_validator.py, dataset_health.py, video_extract.py, degrade.py, transforms.py)
├── engine/                 # Training/inference (trainer.py, inference.py, tiling.py, metrics.py, metrics_stream.py)
├── models/                 # Architectures (registry.py, checkpoint.py, losses.py, archs/rrdbnet.py, archs/swinir.py)
├── device/                 # GPU abstraction (backend.py, kernels.py)
├── utils/                  # Config, I/O, logging, progress, configs/
└── workspace.py            # Workspace discovery, CRUD

frontend/src/
├── App.tsx                 # Root with tab routing
├── screens/                # 7 tab screens (Project, Dataset/Create/Browse/Merge, Model, Training, Metrics, Checkpoints, Inference)
├── store/                  # 9 Zustand stores (project, ui, dataset, model, training, inference, runConfig, checkpoint)
├── hooks/                  # SSE hooks (useSSEConnection, useTrainingSSE, useDatasetSSE)
├── components/             # Shell + UI primitives + domain components
└── lib/                    # API client, types, utilities (tokens.css, eta.ts, vramEstimate.ts, etc.)

src-tauri/
├── src/lib.rs              # Tauri commands (server lifecycle, filesystem)
├── Cargo.toml
└── tauri.conf.json
```

---

## Important Patterns

### Model Registry (decorator-based)
```python
# models/archs/my_model.py
from ..registry import register

@register("my_model")
class MyModel(nn.Module):
    ...

# Auto-registered at import; use via build_model("my_model", config)
```

### Trainer Callbacks
```python
# engine/trainer.py
class TrainerCallback:
    def on_phase(self, phase, ...): pass
    def on_step(self, epoch, batch, ...): pass
    def on_validate(self, epoch, psnr, ssim): pass
    def on_done(self, ...): pass
```

### Config Layering (4-level precedence)
1. Built-in YAMLs (`utils/configs/*.yaml`) — lowest
2. Workspace YAMLs (`<ws>/configs/**/*.yaml`)
3. `--config` file (user-provided)
4. CLI flags (`--batch-size`, `--lr`, etc.) — highest

### SSE Event Types
- Training: `phase`, `step`, `validate`, `hardware`, `done`, `error`
- Dataset: `progress_start`, `progress_update`, `progress_end`, `done`, `error`

---

## Development Notes

- **PyTorch not in pyproject.toml** — installed via `envs/build.sh` with backend-specific index URL (CPU, CUDA 12.1, ROCm 6.3)
- **Test markers:** `unit`, `cli`, `integration`, `gpu`, `slow`, `network`
- **Fixtures** in `tests/conftest.py`: `cli_runner`, `tmp_workspace`, `minimal_dataset`, `sample_image`, `mock_torch_cuda`, etc.
- **Coverage targets:** Core >85%, CLI >90%, Data >80%, Models >85%
- **Frontend dev server** proxies `/api` to `localhost:8765` (configured in `vite.config.ts`)
- **Windows:** Activate venv with `.venv\Scripts\Activate.ps1`; long paths must be enabled

---

## Key Files to Reference

| Purpose | File |
|---------|------|
| CLI command tree | `src/sr_engine/cli/main.py` |
| Config loading/merging | `src/sr_engine/utils/config.py` |
| Workspace management | `src/sr_engine/workspace.py` |
| Dataset builder | `src/sr_engine/data/dataset_builder.py` |
| Trainer (core loop) | `src/sr_engine/engine/trainer.py` |
| Model registry | `src/sr_engine/models/registry.py` |
| Device backend detection | `src/sr_engine/device/backend.py` |
| FastAPI app + routes | `src/sr_engine/api/app.py` |
| Frontend API client | `frontend/src/lib/api.ts` |
| Frontend stores | `frontend/src/store/*.ts` |
| Tauri commands | `src-tauri/src/lib.rs` |
| Architecture docs | `docs/architecture.md` |
| Frontend docs | `docs/frontend.md` |
| CLI reference | `docs/cli-reference.md` |