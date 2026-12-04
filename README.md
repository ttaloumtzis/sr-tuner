# SR Tuner

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Python](https://img.shields.io/badge/Python-3.11%20%7C%203.12-blue.svg)](https://www.python.org/)
[![Rust](https://img.shields.io/badge/Rust-1.77%2B-orange.svg)](https://www.rust-lang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)

A production-ready super-resolution toolkit for training and deploying deep learning models on images and video. Supports NVIDIA (CUDA) and AMD (ROCm) GPUs with a unified CLI, FastAPI REST API, and Tauri 2 desktop GUI.

---

## Why SR Tuner?

Super-resolution workflows typically require stitching together disparate tools for data preparation, training, inference, and deployment. SR Tuner provides a **single, cohesive toolchain** that handles the full lifecycle:

- **Dataset engineering** — configurable degradation pipelines, validation, and merging
- **Training** — SOTA architectures (RRDB-ESRGAN, SwinIR) with mixed precision and streaming metrics
- **Inference** — VRAM-safe tiled processing for images and video
- **Export** — ONNX, TorchScript, SafeTensors for deployment
- **Model versioning** — named instances, versioned checkpoints, per-run metadata
- **Interfaces** — CLI, REST API (SSE streaming), and native desktop GUI

---

## Quick Start

### One-Command Install (Recommended)

```bash
# Linux/macOS
./install.sh

# Windows (PowerShell)
.\install.ps1
```

This handles prerequisites, detects your GPU backend, and builds everything. Options:
- `./install.sh --backend cuda` — force CUDA
- `./install.sh --dev` — dev mode with hot reload
- `./install.sh --docker --backend rocm` — Docker build

### Manual Build (Advanced)

```bash
# 1. Build Python environment (CPU, CUDA, or ROCm)
./envs/build.sh --backend cpu    # or --backend cuda / --backend rocm

# 2. Build desktop app (frontend + Tauri)
./scripts/build.sh

# 3. Quick CLI test
srengine dataset build --input video.mp4 --out ./datasets/my_set
srengine train run --model rrdb_esrgan --dataset ./datasets/my_set
srengine infer run --model checkpoints/model.pth --input input.png --output output.png
```

**Dev mode** (hot reload):
```bash
./scripts/build.sh dev
```

See [Requirements](#requirements) for GPU drivers, distro-specific packages, and Windows setup details.

---

## Platform Quick Reference

| Step | Linux (Debian/Ubuntu) | macOS | Windows (PowerShell) |
|------|----------------------|-------|---------------------|
| **1. System deps** | ```bash<br>sudo apt install python3.12 python3.12-venv build-essential libwebkit2gtk-4.1-dev librsvg2-dev patchelf libssl-dev fuse libayatana-appindicator3-dev ffmpeg<br>``` | ```bash<br>brew install python@3.12 uv node rustup ffmpeg<br>rustup default stable<br>``` | ```powershell<br>winget install Python.Python.3.12<br>irm https://astral.sh/uv/install.ps1 | iex<br>winget install nvm-windows<br>nvm install 18 && nvm use 18<br>winget install Rustlang.Rustup<br># VS Build Tools: "Desktop development with C++"<br># ffmpeg on PATH<br>``` |
| **2. Install** | ```bash<br>./install.sh<br>``` | ```bash<br>./install.sh<br>``` | ```powershell<br>.\install.ps1<br>``` |
| **3. Verify** | ```bash<br>srengine --help<br>``` | ```bash<br>srengine --help<br>``` | ```powershell<br>srengine --help<br>``` |
| **4. Quick test** | ```bash<br>srengine dataset build --input video.mp4 --out ./datasets/test<br>``` | same | same |

> **Prefer one command?** Run `./install.sh` (Linux/macOS) or `.\install.ps1` (Windows) — it handles everything above automatically.

---

## Documentation

| Section | Description |
|---------|-------------|
| [CLI Reference](docs/cli-reference.md) | All commands and options |
| [Architecture](docs/architecture.md) | System design and data flow |
| [Data Pipeline](docs/data-pipeline.md) | Dataset building, validation, merging |
| [Degradation Pipeline](docs/degradation-pipeline.md) | Configurable blur, noise, compression, color transforms |
| [Training](docs/training.md) | Training loop, hyperparameters, validation, metrics |
| [Inference](docs/inference.md) | Image/video inference, tiling, VRAM management |
| [Device Backend](docs/device-backend.md) | CUDA/ROCm abstraction, autocast, flash attention |
| [Frontend](docs/frontend.md) | React/TypeScript + Tauri 2 desktop GUI |
| [Workspace](docs/workspace.md) | Project structure, configuration, model versioning |
| [Development](docs/development.md) | Testing, linting, contributing |
| [Desktop](docs/desktop.md) | Desktop app packaging and distribution |
| [API Reference](docs/api-reference.md) | REST API endpoints and schemas |
| [Comprehensive Reference](docs/comprehensive-reference.md) | Full technical reference |

---

## Features

### Dataset Engineering
- **Frame extraction** from video with OpenCV compatibility validation
- **Configurable degradation pipeline**: Gaussian/motion blur, Gaussian/Poisson/salt-pepper noise, JPEG/JPEG2000 compression, color jitter, downsampling methods
- **Validation**: structure checks, corrupt image detection, scale-factor alignment, black-frame pruning
- **Merging**: combine multiple datasets grouped by scale factor

### Training
- **Architectures**: RRDB (ESRGAN-style) and SwinIR
- **Mixed precision**: bfloat16 / float16 with automatic loss scaling
- **Scheduling**: cosine LR with warmup, configurable epochs
- **Validation**: periodic evaluation with streaming JSONL metrics
- **Checkpointing**: versioned, with per-run metadata

### Inference & Export
- **VRAM-safe tiled processing** for arbitrary-resolution images and video
- **Export formats**: ONNX, TorchScript, SafeTensors
- **Model versioning**: named instances, versioned checkpoints, metadata

### Interfaces
| Interface | Technology | Use Case |
|-----------|------------|----------|
| CLI | Click | Scripting, automation, CI/CD |
| REST API | FastAPI + SSE | Integration, remote training, progress streaming |
| Desktop GUI | React 18 + TypeScript + Tauri 2 | Interactive workflows, visual comparison |

### Infrastructure
- **Workspace management**: structured dirs (`datasets/`, `models/`, `experiments/`, `configs/`) with auto-discovery
- **Device abstraction**: unified CUDA/ROCm detection, autocast dtype selection, flash attention support
- **Background job management**: cancellation, progress, subprocess isolation

---

## Requirements

### Manual Prerequisites

| Component | Runtime | Purpose |
|-----------|---------|---------|
| CLI + API server | Python ≥3.11, <3.13 + [uv](https://docs.astral.sh/uv/) | ML operations, dataset pipeline, REST API |
| GPU acceleration | NVIDIA driver ≥535 (CUDA 12.1) or ROCm 6.3 | Training/inference on GPU |
| Desktop GUI | Node.js ≥18 + npm | Frontend development and builds |
| Desktop shell | Rust ≥1.77 (edition 2021) via [rustup](https://rustup.rs/) | Native Tauri binary |
| Frame extraction | `ffmpeg` on PATH | Video → frames for dataset building |

### Platform-Specific

<details>
<summary><strong>Linux</strong></summary>

```bash
# Ubuntu 24.04+ / Debian
sudo apt install python3.12 python3.12-venv build-essential \
  libwebkit2gtk-4.1-dev librsvg2-dev patchelf libssl-dev fuse libayatana-appindicator3-dev ffmpeg

# Arch / CachyOS / Manjaro
sudo pacman -S webkit2gtk-4.1 patchelf fuse2 ffmpeg

# Fedora
sudo dnf install webkit2gtk4.1-devel patchelf fuse gcc-c++ ffmpeg
```

**AppImage note (Arch/CachyOS):** If `linuxdeploy` fails with `libavif-<hash>.so` missing:
```bash
sudo ln -s /usr/lib/libavif.so.16.4.2 /usr/lib/libavif-8a7f9d56.so.16.4.2
```
</details>

<details>
<summary><strong>macOS</strong></summary>

```bash
xcode-select --install
brew install python@3.12 uv node rustup ffmpeg
rustup default stable
```

Apple Silicon (M1/M2/M3): native ARM64, MPS acceleration — no CUDA/ROCm needed.
</details>

<details>
<summary><strong>Windows</strong></summary>

```powershell
# Prerequisites
winget install Python.Python.3.12
powershell -c "irm https://astral.sh/uv/install.ps1 | iex"
winget install nvm-windows
nvm install 18 && nvm use 18
winget install Rustlang.Rustup
# VS Build Tools: "Desktop development with C++"
# ffmpeg on PATH

# Required settings
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
# Enable long paths (admin, then reboot):
New-ItemProperty -Path HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force
```

**WSL recommended** for backend builds. Frontend/desktop run on Windows and connect to API in WSL.

**AMD ROCm on Windows**: only via AMD Adrenalin driver (24.12.1+) with bundled Python 3.12 + custom PyTorch. See [Windows ROCm guide](docs/device-backend.md#amd-rocm-on-windows).
</details>

### GPU Backends

| Backend | Driver / Runtime | PyTorch Index |
|---------|------------------|---------------|
| `cpu` | None | `download.pytorch.org/whl/cpu` |
| `cuda` | NVIDIA ≥535 (CUDA 12.1) | `download.pytorch.org/whl/cu121` |
| `rocm` | ROCm 6.3 (`cat /opt/rocm/.info/version`) | `download.pytorch.org/whl/rocm6.3` |

> **ROCm version must match** — HIP ABI is not guaranteed compatible across major versions.

### Auto-Installed (by build scripts)

| Dependency | Installed By |
|------------|--------------|
| Tauri CLI (`cargo-tauri` ^2) | `scripts/build.sh check` |
| PyTorch + torchvision | `envs/build.sh` / `build.ps1` |
| LPIPS (perceptual loss) | `envs/build.sh` / `build.ps1` |
| npm packages | `scripts/build.sh frontend` |
| PyInstaller | `scripts/build-sidecar.sh` (disposable venv) |

### Docker

Pre-built images in `envs/docker/`:
- `Dockerfile.cuda` — `nvidia/cuda:12.1-runtime-ubuntu22.04`
- `Dockerfile.rocm` — `rocm/dev-ubuntu-22.04:6.2`

---

## Commands

### Build Orchestration (`scripts/build.sh` / `build.ps1`)

| Command | Description |
|---------|-------------|
| *(none)* | Frontend + Tauri |
| `all` | Clean + full build (sidecar auto-detected) |
| `frontend` | Frontend only |
| `tauri` | Tauri only (frontend pre-built) |
| `sidecar [cpu\|cuda\|rocm]` | Python sidecar (backend from `.venv` if omitted) |
| `dev` | Vite + Tauri hot-reload dev server |
| `clean` | Remove build artifacts |
| `deep-clean` | `clean` + wipe Cargo `target/` |
| `check` | Verify prerequisites |
| `-j` / `--parallel` | Build frontend and sidecar concurrently |

### CLI Quick Reference

```bash
# Dataset
srengine dataset build --input video.mp4 --out ./datasets/my_set
srengine dataset validate --dataset ./datasets/my_set
srengine dataset merge --datasets ./datasets/set1 ./datasets/set2 --out ./datasets/merged
srengine dataset prune --dataset ./datasets/my_set

# Training
srengine train run --model rrdb_esrgan --dataset ./datasets/my_set
srengine train run --model swinir --dataset ./datasets/my_set --config configs/train/custom.yaml

# Inference
srengine infer run --model checkpoints/model.pth --input input.png --output output.png
srengine infer run --model checkpoints/model.pth --input video.mp4 --output output.mp4

# Model management
srengine model create --name my_model --arch rrdb_esrgan
srengine model list
srengine model export --model my_model --format onnx

# API server (required for desktop GUI)
srengine serve start   # :8765

# Workspace
srengine workspace init --path ./my_project
srengine workspace check
```

Full reference: [`docs/cli-reference.md`](docs/cli-reference.md) • All commands support `--help`.

### Python API

```python
from sr_engine.models.registry import build_model
from sr_engine.data.datasets import PairedImageFolderDataset
from sr_engine.engine.inference import infer_image

model = build_model("swinir", {"name": "swinir", "scale": 4, "embed_dim": 180})
dataset = PairedImageFolderDataset("datasets/my_set")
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
├── envs/               # Environment builder & verification scripts
├── scripts/            # Build orchestration (build.sh, build-sidecar.sh)
├── src/sr_engine/
│   ├── cli/            # Click CLI commands
│   ├── api/            # FastAPI REST API (routes, schemas, SSE, task mgmt)
│   ├── data/           # Dataset pipeline (build, validate, degrade, merge)
│   ├── device/         # CUDA/ROCm abstraction layer
│   ├── engine/         # Training loop, inference, metrics
│   ├── models/         # Model architectures (RRDB, SwinIR), checkpointing
│   └── utils/          # Config loading, I/O, logging, progress reporting
├── frontend/           # React/TypeScript desktop GUI
├── src-tauri/          # Tauri 2 Rust shell
├── tests/              # pytest suite
└── docs/               # Documentation
```

---

## Configuration

Defaults in `src/sr_engine/utils/configs/` → copied to workspace on `workspace init`. Override via workspace copies or `--config`.

| File | Contents |
|------|----------|
| `configs/train/base.yaml` | Hyperparameters (batch size, LR, epochs, loss weights, mixed precision) |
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

## Development

```bash
uv sync --group dev        # pytest, ruff
uv run pytest tests/
uv run ruff check src/
```

PyInstaller is not a dev dependency — `scripts/build-sidecar.sh` installs it into a disposable scratch venv only when packaging a release.

---

## License

MIT — see [LICENSE](LICENSE).

---

## Contributing

See [Development Guide](docs/development.md) for testing, linting, and contribution workflow.