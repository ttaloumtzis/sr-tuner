#!/usr/bin/env bash
# Unified install script for sr-engine (Linux/macOS)
# Installs all prerequisites and builds the development environment

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$SCRIPT_DIR"

log_info()  { echo -e "${BLUE}[INFO]${NC} $*"; }
log_ok()    { echo -e "${GREEN}[OK]${NC}  $*"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }

# Configuration
BACKEND="${BACKEND:-auto}"  # auto, cpu, cuda, rocm
SKIP_SYSTEM_DEPS="${SKIP_SYSTEM_DEPS:-false}"
NON_INTERACTIVE="${NON_INTERACTIVE:-false}"

# Detect OS
detect_os() {
    case "$(uname -s)" in
        Linux*)   OS="linux" ;;
        Darwin*)  OS="macos" ;;
        *)        log_error "Unsupported OS: $(uname -s)"; exit 1 ;;
    esac
    log_info "Detected OS: $OS"
}

# Detect Linux distribution
detect_distro() {
    if [[ -f /etc/os-release ]]; then
        . /etc/os-release
        DISTRO="$ID"
        VERSION="$VERSION_ID"
    else
        DISTRO="unknown"
        VERSION="unknown"
    fi
    log_info "Detected distro: $DISTRO $VERSION"
}

# Check if command exists
has_cmd() { command -v "$1" >/dev/null 2>&1; }

# Prompt yes/no
prompt_yn() {
    [[ "$NON_INTERACTIVE" == "true" ]] && return 0
    local prompt="$1 [y/N] "
    read -r -p "$prompt" response
    [[ "$response" =~ ^[Yy]$ ]]
}

# Install uv
install_uv() {
    if has_cmd uv; then
        log_ok "uv already installed: $(uv --version)"
        return 0
    fi
    log_info "Installing uv..."
    curl -fsSL https://astral.sh/uv/install.sh | bash
    export PATH="$HOME/.local/bin:$PATH"
    log_ok "uv installed"
}

# Install Python via uv
install_python() {
    if has_cmd python3.12 || has_cmd python3.11; then
        log_ok "Python already available"
        return 0
    fi
    log_info "Installing Python 3.12 via uv..."
    uv python install 3.12
    log_ok "Python installed"
}

# Install Node.js via nvm
install_node() {
    if has_cmd node && [[ $(node --version | sed 's/v//' | cut -d. -f1) -ge 18 ]]; then
        log_ok "Node.js already installed: $(node --version)"
        return 0
    fi
    log_info "Installing Node.js 18+ via nvm..."
    if [[ ! -d "$HOME/.nvm" ]]; then
        curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.0/install.sh | bash
    fi
    export NVM_DIR="$HOME/.nvm"
    # shellcheck source=/dev/null
    [[ -s "$NVM_DIR/nvm.sh" ]] && source "$NVM_DIR/nvm.sh"
    nvm install 18
    nvm use 18
    log_ok "Node.js installed: $(node --version)"
}

# Install Rust via rustup
install_rust() {
    if has_cmd rustc && [[ $(rustc --version | cut -d' ' -f2) > "1.77" ]] || has_cmd cargo; then
        log_ok "Rust already installed: $(rustc --version)"
        return 0
    fi
    log_info "Installing Rust via rustup..."
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
    export PATH="$HOME/.cargo/bin:$PATH"
    # shellcheck source=/dev/null
    source "$HOME/.cargo/env"
    rustup default stable
    log_ok "Rust installed: $(rustc --version)"
}

# Install system dependencies (Linux)
install_system_deps_linux() {
    case "$DISTRO" in
        ubuntu|debian|linuxmint|pop|elementary|zorin)
            log_info "Installing system dependencies for Debian/Ubuntu..."
            sudo apt update
            sudo apt install -y \
                build-essential \
                libwebkit2gtk-4.1-dev \
                librsvg2-dev \
                patchelf \
                libssl-dev \
                fuse \
                libayatana-appindicator3-dev \
                ffmpeg \
                pkg-config \
                curl \
                git
            ;;
        arch|manjaro|cachyos|endeavouros|garuda)
            log_info "Installing system dependencies for Arch/Manjaro..."
            sudo pacman -Sy --needed \
                base-devel \
                webkit2gtk-4.1 \
                patchelf \
                fuse2 \
                ffmpeg \
                pkg-config \
                curl \
                git
            ;;
        fedora|rhel|centos|rocky|alma)
            log_info "Installing system dependencies for Fedora/RHEL..."
            sudo dnf install -y \
                gcc-c++ \
                webkit2gtk4.1-devel \
                patchelf \
                fuse \
                ffmpeg \
                pkg-config \
                curl \
                git
            ;;
        opensuse*)
            log_info "Installing system dependencies for openSUSE..."
            sudo zypper install -y \
                gcc-c++ \
                webkit2gtk-4_1-devel \
                patchelf \
                fuse \
                ffmpeg \
                pkg-config \
                curl \
                git
            ;;
        *)
            log_warn "Unknown distro '$DISTRO'. Please install Tauri dependencies manually."
            log_warn "See: https://tauri.app/v2/guides/getting-started/prerequisites/"
            ;;
    esac
}

# Install system dependencies (macOS)
install_system_deps_macos() {
    if ! has_cmd brew; then
        log_info "Installing Homebrew..."
        /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
        eval "$(/opt/homebrew/bin/brew shellenv)" 2>/dev/null || eval "$(/usr/local/bin/brew shellenv)"
    fi
    log_info "Installing system dependencies via Homebrew..."
    brew install \
        python@3.12 \
        uv \
        node \
        ffmpeg \
        pkg-config \
        git
    # Rust via rustup (handled separately)
}

# Detect GPU backend with viability checks
detect_backend() {
    if [[ "$BACKEND" != "auto" ]]; then
        log_info "Using explicit backend: $BACKEND"
        return 0
    fi

    # Check for NVIDIA GPU with viable CUDA
    if has_cmd nvidia-smi; then
        log_info "NVIDIA GPU detected, checking CUDA viability..."
        if check_cuda_viable; then
            BACKEND="cuda"
            log_ok "CUDA backend viable → using CUDA"
        else
            log_warn "CUDA not viable (driver too old or missing runtime) → falling back to CPU"
            BACKEND="cpu"
        fi
    # Check for AMD ROCm
    elif [[ -d /opt/rocm ]] || has_cmd rocm-smi; then
        log_info "ROCm detected, checking viability..."
        if check_rocm_viable; then
            BACKEND="rocm"
            log_ok "ROCm backend viable → using ROCm"
        else
            log_warn "ROCm not viable (version mismatch or missing runtime) → falling back to CPU"
            BACKEND="cpu"
        fi
    # Check for Apple Silicon (MPS)
    elif [[ "$OS" == "macos" ]] && [[ "$(uname -m)" == "arm64" ]]; then
        log_info "Apple Silicon detected → CPU backend (PyTorch MPS supported automatically)"
        BACKEND="cpu"
    else
        BACKEND="cpu"
        log_info "No viable GPU detected → CPU backend"
    fi
}

# Check if CUDA is viable for PyTorch
check_cuda_viable() {
    # Check nvidia-smi works and parse driver version
    local driver_version
    driver_version=$(nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>/dev/null | head -1)
    if [[ -z "$driver_version" ]]; then
        log_warn "  nvidia-smi found but couldn't query driver version"
        return 1
    fi

    # Extract major version (e.g., "550.90.07" -> 550)
    local driver_major
    driver_major=$(echo "$driver_version" | cut -d. -f1)

    # CUDA 12.1 requires driver >= 535
    if [[ "$driver_major" -ge 535 ]]; then
        log_info "  Driver version: $driver_version (>= 535, CUDA 12.1 compatible)"
        return 0
    else
        log_warn "  Driver version: $driver_version (< 535, CUDA 12.1 NOT compatible)"
        return 1
    fi
}

# Check if ROCm is viable for PyTorch
check_rocm_viable() {
    local rocm_version=""

    # Try to get version from /opt/rocm/.info/version
    if [[ -f /opt/rocm/.info/version ]]; then
        rocm_version=$(cat /opt/rocm/.info/version 2>/dev/null)
    elif has_cmd rocm-smi; then
        # Try to parse from rocm-smi output
        rocm_version=$(rocm-smi --showversion 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -1)
    fi

    if [[ -z "$rocm_version" ]]; then
        log_warn "  ROCm found but couldn't determine version"
        return 1
    fi

    # Extract major.minor (e.g., "6.3.1" -> 6.3)
    local rocm_major_minor
    rocm_major_minor=$(echo "$rocm_version" | cut -d. -f1,2)

    # We target ROCm 6.3 in build.sh
    if [[ "$rocm_major_minor" == "6.3" ]] || [[ "$rocm_major_minor" == "6.2" ]]; then
        log_info "  ROCm version: $rocm_version (compatible with PyTorch rocm6.3 wheel)"
        return 0
    else
        log_warn "  ROCm version: $rocm_version (may not match PyTorch rocm6.3 wheel)"
        log_warn "  You can still try ROCm, but update TORCH_INDEX in envs/build.sh if needed"
        # Allow ROCm but warn - user can override with BACKEND=rocm
        return 0
    fi
}

# Build Python environment
build_python_env() {
    log_info "Building Python environment (backend: $BACKEND)..."
    cd "$PROJECT_ROOT"
    if [[ "$OS" == "linux" ]] || [[ "$OS" == "macos" ]]; then
        ./envs/build.sh --backend "$BACKEND"
    else
        log_error "Unknown OS for build script"
        exit 1
    fi
    log_ok "Python environment ready"
}

# Install frontend dependencies
install_frontend() {
    log_info "Installing frontend dependencies..."
    cd "$PROJECT_ROOT/frontend"
    npm install
    log_ok "Frontend dependencies installed"
}

# Verify installation
verify_install() {
    log_info "Verifying installation..."
    cd "$PROJECT_ROOT"

    # Check Python env
    if [[ -d .venv ]]; then
        log_ok ".venv exists"
        # shellcheck source=/dev/null
        source .venv/bin/activate
        python -c "import torch; print(f'PyTorch: {torch.__version__}'); print(f'CUDA available: {torch.cuda.is_available()}')"
    else
        log_warn ".venv not found"
    fi

    # Check frontend
    if [[ -d frontend/node_modules ]]; then
        log_ok "Frontend node_modules exists"
    else
        log_warn "Frontend node_modules not found"
    fi

    # Check Tauri CLI
    if cargo tauri --version >/dev/null 2>&1; then
        log_ok "Tauri CLI available"
    else
        log_warn "Tauri CLI not installed (will be installed on first build)"
    fi

    log_ok "Installation verification complete"
}

# Print next steps
print_next_steps() {
    cat <<EOF

${GREEN}╔══════════════════════════════════════════════════════════════╗
║                    Installation Complete!                    ║
╚══════════════════════════════════════════════════════════════╝${NC}

Selected backend: ${BACKEND}

Next steps:

  ${BLUE}# Build the desktop app${NC}
  ./scripts/build.sh              # frontend + Tauri
  ./scripts/build.sh dev          # hot-reload dev mode
  ./scripts/build.sh all          # clean + full build (with sidecar)

  ${BLUE}# Run CLI commands${NC}
  source .venv/bin/activate
  srengine --help
  srengine serve start            # Start API server on :8765

  ${BLUE}# Run tests${NC}
  uv run pytest tests/ -m "unit"

  ${BLUE}# Documentation${NC}
  docs/architecture.md
  docs/frontend.md
  docs/cli-reference.md

${YELLOW}Backend override:${NC} If you want a different backend, re-run with:
  BACKEND=cuda ./install.sh       # Force CUDA (requires NVIDIA driver >= 535)
  BACKEND=rocm ./install.sh       # Force ROCm (requires ROCm 6.2/6.3)
  BACKEND=cpu ./install.sh        # Force CPU

${YELLOW}Note:${NC} Restart your shell or run 'source ~/.bashrc' (or ~/.zshrc) to ensure
uv, nvm, and cargo are in your PATH for future sessions.
EOF
}

# Main
main() {
    cat <<EOF
${BLUE}╔══════════════════════════════════════════════════════════════╗
║              sr-engine Unified Installer                      ║
║         Super-resolution engine for images & video           ║
╚══════════════════════════════════════════════════════════════╝${NC}

This script will:
  1. Install system dependencies (requires sudo)
  2. Install uv, Python 3.12, Node.js 18+, Rust
  3. Build the Python environment (PyTorch + deps)
  4. Install frontend npm packages

Backend: ${BACKEND}
EOF

    if [[ "$NON_INTERACTIVE" != "true" ]]; then
        if ! prompt_yn "Continue?"; then
            log_info "Aborted by user"
            exit 0
        fi
    fi

    detect_os
    [[ "$OS" == "linux" ]] && detect_distro

    if [[ "$SKIP_SYSTEM_DEPS" != "true" ]]; then
        if [[ "$OS" == "linux" ]]; then
            install_system_deps_linux
        elif [[ "$OS" == "macos" ]]; then
            install_system_deps_macos
        fi
    else
        log_info "Skipping system dependencies (SKIP_SYSTEM_DEPS=true)"
    fi

    install_uv
    install_python
    install_node
    install_rust

    detect_backend
    build_python_env
    install_frontend
    verify_install
    print_next_steps
}

main "$@"