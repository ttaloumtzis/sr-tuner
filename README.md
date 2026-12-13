# sr-engine

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.11%20%7C%203.12-blue.svg)](https://www.python.org/)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.4%2B-orange.svg)](https://pytorch.org/)
[![Rust](https://img.shields.io/badge/Rust-1.77%2B-orange.svg)](https://rust-lang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)
[![Tauri](https://img.shields.io/badge/Tauri-2-blueviolet.svg)](https://tauri.app/)

**sr-engine** is a super-resolution engine for training and running deep learning models on images and video. It supports NVIDIA (CUDA) and AMD (ROCm) GPUs, provides a unified CLI, FastAPI REST API, Tauri desktop GUI, model versioning, and configurable degradation pipelines.

---

## Features

| Category | Capabilities |
|----------|--------------|
| **Dataset Pipeline** | Video frame extraction (OpenCV-validated), configurable degradation (blur, noise, JPEG/JPEG2000, color jitter, downsampling), HR/LR pair generation, dataset validation & health checks, multi-dataset merging by scale |
| **Training** | RRDB (ESRGAN-style) & SwinIR architectures, mixed-precision (bf16/fp16), cosine LR schedule with warmup, validation split, streaming JSONL metrics, callback-based extensibility |
| **Inference** | Image & video super-resolution, VRAM-safe tiled processing, ONNX/TorchScript/SafeTensors export |
| **Model Management** | Named instances, versioned checkpoints, per-run metadata, registry-based architecture discovery |
| **Workspace** | Structured project dirs (`datasets/`, `models/`, `experiments/`, `configs/`), auto-discovery via marker file |
| **Device Abstraction** | Unified CUDA/ROCm/CPU detection, autocast dtype selection, flash attention support |
| **Interfaces** | Click CLI (standalone aliases), FastAPI REST API (SSE progress streaming, background jobs), React/TypeScript + Tauri 2 desktop GUI |

---

## Quick Start

### One-Line Install (Linux/macOS)
```bash
curl -fsSL https://raw.githubusercontent.com/ttaloumtzis/sr-tuner/main/install.sh | bash
```

### One-Line Install (Windows PowerShell)
```powershell
irm https://raw.githubusercontent.com/ttaloumtzis/sr-tuner/main/install.ps1 | iex
```

### Or Clone & Run Locally
```bash
git clone https://github.com/ttaloumtzis/sr-tuner.git
cd sr-tuner
./install.sh              # Linux/macOS
.\install.ps1             # Windows
```

The installer handles everything: system dependencies, uv/Python/Node.js/Rust, PyTorch (CPU/CUDA/ROCm), and frontend packages.

---

## Requirements

### Manual Prerequisites

| Component | Runtime | Purpose |
|-----------|---------|---------|
| **CLI + API Server** | Python ≥3.11, <3.13 + [uv](https://docs.astral.sh/uv/) | ML operations, dataset pipeline, REST API |
| **GPU Acceleration** | NVIDIA driver ≥535 (CUDA 12.1) or ROCm 6.3 | GPU training/inference |
| **Desktop GUI** | Node.js ≥18 + npm | Frontend dev & builds |
| **Desktop Shell** | Rust ≥1.77 (edition 2021) via [rustup](https://rustup.rs/) | Tauri binary |
| **Frame Extraction** | `ffmpeg` on PATH | Video frame extraction |

### Platform-Specific System Dependencies

<details>
<summary><strong>Linux (Debian/Ubuntu)</strong></summary>

```bash
sudo apt install -y \
  build-essential libwebkit2gtk-4.1-dev librsvg2-dev patchelf \
  libssl-dev fuse libayatana-appindicator3-dev ffmpeg pkg-config
```
</details>

<details>
<summary><strong>Linux (Arch/Manjaro/CachyOS)</strong></summary>

```bash
sudo pacman -S webkit2gtk-4.1 patchelf fuse2 ffmpeg pkg-config base-devel
```
</details>

<details>
<summary><strong>Linux (Fedora/RHEL)</strong></summary>

```bash
sudo dnf install webkit2gtk4.1-devel patchelf fuse ffmpeg pkg-config gcc-c++
```
</details>

<details>
<summary><strong>macOS</strong></summary>

```bash
brew install python@3.12 uv node ffmpeg pkg-config git
# Rust via: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```
</details>

<details>
<summary><strong>Windows</strong></summary>

- **Python 3.11/3.12**: [python.org](https://python.org) (check "Add to PATH")
- **uv**: `powershell -c "irm https://astral.sh/uv/install.ps1 | iex"`
- **Node.js 18+**: `winget install nvm-windows` → `nvm install 18 && nvm use 18`
- **Rust**: `winget install Rustlang.Rustup`
- **VS Build Tools**: [Visual C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) — select "Desktop development with C++"
- **WebView2**: Built into Windows 10 1803+ / Windows 11
- **ffmpeg**: Download from [ffmpeg.org](https://ffmpeg.org/download.html) and add to PATH

> **Windows Setup Notes**
> - Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (required for `.ps1` scripts)
> - Enable long paths (Admin PowerShell, then reboot):
>   ```powershell
>   New-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force
>   ```
> - Activate venv with `.venv\Scripts\Activate.ps1` (not `source`)
> - For ROCm on Windows: use AMD Adrenalin driver (24.12.1+) which bundles Python 3.12 + custom PyTorch

---

## GPU Backends

The `envs/build.sh` / `envs/build.ps1` scripts install PyTorch from backend-specific indexes:

| Backend | Driver / Runtime | PyTorch Index |
|---------|------------------|---------------|
| `cpu` | None | `https://download.pytorch.org/whl/cpu` |
| `cuda` | NVIDIA driver ≥535 (CUDA 12.1) | `https://download.pytorch.org/whl/cu121` |
| `rocm` | ROCm 6.3 runtime | `https://download.pytorch.org/whl/rocm6.3` |

> **ROCm on Linux**: PyTorch ROCm wheel must match your ROCm version. Check with `cat /opt/rocm/.info/version`. Update `TORCH_INDEX` in `envs/build.sh` if needed.

---

## Commands

### Python Environment

```bash
# Build environment (auto-detects GPU, or specify --backend cpu|cuda|rocm)
./envs/build.sh --backend cpu       # Linux/macOS
.\envs\build.ps1 -Backend cpu       # Windows

# Activate venv
source .venv/bin/activate           # Linux/macOS
.venv\Scripts\Activate.ps1          # Windows
```

### CLI Usage

```bash
# Dataset building
srengine dataset build --input video.mp4 --out ./datasets/my_set

# Training
srengine train run --model rrdb_esrgan --dataset ./datasets/my_set

# Inference
srengine infer run --model checkpoints/model.pth --input input.png --output output.png

# API Server (required for desktop GUI)
srengine serve start                # FastAPI on :8765
```

All commands support `--help`. Full reference: [`docs/cli-reference.md`](docs/cli-reference.md)

### Development

```bash
# Install dev dependencies (pytest, ruff)
uv sync --group dev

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

| Command | Description |
|---------|-------------|
| *(none)* | Build frontend + Tauri |
| `all` | Clean + full build (with sidecar) |
| `frontend` | Frontend only |
| `tauri` | Tauri only (frontend must be built) |
| `sidecar [cpu\|cuda\|rocm]` | Build Python sidecar |
| `dev` | Vite + Tauri hot-reload dev server |
| `clean` | Remove build artifacts |
| `deep-clean` | Clean + wipe Cargo target |
| `check` | Verify prerequisites |

Options: `-j`/`--parallel` builds frontend and sidecar concurrently.

---

## Running the Built App

| Platform | Artifact | Command |
|----------|----------|---------|
| **Linux** | AppImage | `chmod +x SR_Tuner_*.AppImage && ./SR_Tuner_*.AppImage` |
| **Linux** | .deb | `sudo dpkg -i SR_Tuner_*.deb && sr-tuner` |
| **Linux** | .rpm | `sudo rpm -i SR_Tuner_*.rpm && sr-tuner` |
| **macOS** | .dmg | `open SR_Tuner_*.dmg` (drag to Applications) |
| **Windows** | .msi | `msiexec /i SR_Tuner_*.msi /quiet` |
| **Windows** | .exe | `& "SR Tuner.exe"` |
| **Any** | Dev mode | `./scripts/build.sh dev` |

> **macOS Gatekeeper**: First launch may require `xattr -cr "/Applications/SR Tuner.app"`

---

## Python API

```python
from sr_engine.models.registry import build_model
from sr_engine.data.datasets import PairedImageFolderDataset
from sr_engine.engine.inference import infer_image

# Build model
model = build_model("swinir", {"name": "swinir", "scale": 4, "embed_dim": 180})

# Load dataset
dataset = PairedImageFolderDataset("datasets/my_set")

# Run inference
infer_image(
    model_checkpoint="checkpoints/model.pth",
    input_path="input.png",
    output_path="output.png",
    device="cuda"
)
```

---

## Project Structure

```
sr-tuner/
├── install.sh              # Unified installer (Linux/macOS)
├── install.ps1             # Unified installer (Windows)
├── envs/                   # Environment builder & verification
│   ├── build.sh            # Python env build (Linux/macOS)
│   ├── build.ps1           # Python env build (Windows)
│   └── docker/             # Dockerfiles for CUDA/ROCm
├── scripts/                # Build orchestration
│   ├── build.sh            # Frontend + Tauri (Linux/macOS)
│   ├── build.ps1           # Frontend + Tauri (Windows)
│   └── build-sidecar.sh    # Python sidecar binary
├── src/sr_engine/
│   ├── cli/                # Click CLI commands
│   ├── api/                # FastAPI REST API (routes, SSE, workers)
│   ├── data/               # Dataset pipeline (build, validate, degrade, merge)
│   ├── device/             # CUDA/ROCm abstraction layer
│   ├── engine/             # Trainer, inference, tiling, metrics
│   ├── models/             # Architectures, registry, checkpoints, losses
│   ├── utils/              # Config, I/O, logging, progress
│   └── workspace.py        # Workspace discovery, CRUD
├── frontend/               # React/TypeScript desktop GUI
│   ├── src/
│   │   ├── App.tsx         # Root with tab routing
│   │   ├── screens/        # 7 tab screens
│   │   ├── store/          # 9 Zustand stores
│   │   ├── hooks/          # SSE hooks (useTrainingSSE, etc.)
│   │   ├── components/     # Shell + UI primitives
│   │   └── lib/            # API client, types, utilities
│   └── package.json
├── src-tauri/              # Tauri 2 desktop shell (Rust)
│   ├── src/lib.rs          # Tauri commands (server lifecycle, fs)
│   └── tauri.conf.json
├── tests/                  # pytest suite
└── docs/                   # Documentation
    ├── architecture.md
    ├── frontend.md
    ├── cli-reference.md
    ├── training.md
    ├── inference.md
    ├── data-pipeline.md
    ├── degradation-pipeline.md
    ├── device-backend.md
    ├── workspace.md
    └── desktop.md
```

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                    Desktop GUI (frontend/)                          │
│              React 18 + TypeScript + Zustand                        │
└────────────────────────────┬────────────────────────────────────────┘
                             │ HTTP (localhost:8765)
┌────────────────────────────▼────────────────────────────────────────┐
│                   Tauri 2 Shell (src-tauri/)                        │
│            Rust process manager, filesystem access                  │
└────────────────────────────┬────────────────────────────────────────┘
                             │ HTTP (localhost:8765)
┌────────────────────────────▼────────────────────────────────────────┐
│                  HTTP API Layer (api/)                              │
│        FastAPI + Uvicorn │ Pydantic schemas │ SSE events           │
│        Background workers │ Task manager │ Event bus                │
├─────────────────────────────────────────────────────────────────────┤
│  CLI Layer (cli/)          Config Layer (utils/config.py)          │
│  Workspace Layer (workspace.py)                                    │
├─────────────────────────────────────────────────────────────────────┤
│  Data Pipeline (data/)     Engine Layer (engine/)                  │
├─────────────────────────────────────────────────────────────────────┤
│  Models Layer (models/)    Device Layer (device/)                  │
└─────────────────────────────────────────────────────────────────────┘
```

**Key Patterns:**
- **Registry (decorator)**: `@register("name")` auto-registers models at import time
- **Callbacks**: `TrainerCallback` with lifecycle hooks (`on_phase`, `on_step`, `on_validate`, `on_done`)
- **Config Layering**: 4-level precedence (builtin → workspace → file → CLI flags)
- **SSE Events**: `phase`, `step`, `validate`, `hardware`, `done`, `error` (training); `progress_*`, `done`, `error` (datasets)

Full architecture: [`docs/architecture.md`](docs/architecture.md)

---

## Configuration

Defaults ship in `src/sr_engine/utils/configs/` and are copied to the workspace on `workspace init`. Override by editing workspace copies or passing `--config`.

| Config File | Contents |
|-------------|----------|
| `configs/train/base.yaml` | Training hyperparameters (batch size, LR, epochs, loss weights, mixed precision) |
| `configs/datasets/video_pairs.yaml` | Degradation pipeline (blur, noise, JPEG, JPEG2000, color jitter, resize) |
| `configs/models/swinir.yaml` | SwinIR architecture |
| `configs/models/rrdb_esrgan.yaml` | RRDB-ESRGAN architecture |

---

## Supported Models

| Name | Registry Key | Architecture | Scale |
|------|--------------|--------------|-------|
| RRDB-ESRGAN | `rrdb_esrgan` | Residual-in-Residual Dense Blocks + nearest-neighbour upsampler | 4× (configurable) |
| SwinIR | `swinir` | Swin Transformer + pixel-shuffle upsampler | 4× (configurable) |

---

## Docker Alternative

Pre-built images for CUDA and ROCm in `envs/docker/`:

```bash
# CUDA
docker build -f envs/docker/Dockerfile.cuda -t sr-engine:cuda .

# ROCm
docker build -f envs/docker/Dockerfile.rocm -t sr-engine:rocm .
```

Based on `nvidia/cuda:12.1-runtime-ubuntu22.04` and `rocm/dev-ubuntu-22.04:6.2`. Handles all system deps and Python env inside container.

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run tests & lint: `uv run pytest tests/ -m "not gpu" && uv run ruff check src/ tests/`
5. Commit (`git commit -m 'feat: add amazing feature'`)
6. Push to your fork and open a Pull Request

### Code Style
- Python: `ruff` (lint + format), type hints encouraged
- TypeScript: `tsc --noEmit`, ESLint via Vite
- Rust: `cargo fmt`, `cargo clippy`

### Test Coverage Targets
- Core engine: > 85%
- CLI commands: > 90%
- Data pipeline: > 80%
- Models: > 85%

---

## License

MIT — see [LICENSE](LICENSE).

---

## Links

- **Documentation**: [`docs/`](docs/)
- **Architecture**: [`docs/architecture.md`](docs/architecture.md)
- **Frontend Guide**: [`docs/frontend.md`](docs/frontend.md)
- **CLI Reference**: [`docs/cli-reference.md`](docs/cli-reference.md)
- **Issues**: [GitHub Issues](https://github.com/ttaloumtzis/sr-tuner/issues)
- **Discussions**: [GitHub Discussions](https://github.com/ttaloumtzis/sr-tuner/discussions)