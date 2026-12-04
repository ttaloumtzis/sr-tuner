#!/usr/bin/env bash
# Unified installer for SR Tuner
# Usage: ./install.sh [OPTIONS]
#   --backend cpu|cuda|rocm     GPU backend (default: auto-detect)
#   --dev                       Build dev mode (hot reload) instead of release
#   --docker                    Use Docker instead of native install
#   --skip-prereqs              Skip system package checks
#   --skip-frontend             Skip frontend/Tauri build
#   --skip-sidecar              Skip Python sidecar build
#   --verbose                   Verbose output
#   --dry-run                   Print commands without executing
#   --help                      Show help

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Defaults
BACKEND="cpu"
DEV_MODE=false
USE_DOCKER=false
SKIP_PREREQS=false
SKIP_FRONTEND=false
SKIP_SIDECAR=false
VERBOSE=false
DRY_RUN=false

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Logging
log_info() { echo -e "${BLUE}[INFO]${NC} $*"; }
log_success() { echo -e "${GREEN}[OK]${NC} $*"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
log_error() { echo -e "${RED}[ERROR]${NC} $*"; }
log_verbose() { [[ "$VERBOSE" == true ]] && echo -e "${BLUE}[DEBUG]${NC} $*" || true; }

# Dry-run wrapper
run() {
    if [[ "$DRY_RUN" == true ]]; then
        echo -e "${YELLOW}[DRY-RUN]${NC} $*"
    else
        log_verbose "Running: $*"
        eval "$@"
    fi
}

# Help
show_help() {
    cat <<EOF
SR Tuner Unified Installer

Usage: ./install.sh [OPTIONS]

Options:
  --backend cpu|cuda|rocm     GPU backend (default: auto-detect)
  --dev                       Build dev mode (hot reload) instead of release
  --docker                    Use Docker instead of native install
  --skip-prereqs              Skip system package checks
  --skip-frontend             Skip frontend/Tauri build
  --skip-sidecar              Skip Python sidecar build
  --verbose                   Verbose output
  --dry-run                   Print commands without executing
  --help                      Show this help

Examples:
  ./install.sh                          # Auto-detect backend, full install
  ./install.sh --backend cuda           # Force CUDA backend
  ./install.sh --dev                    # Dev mode with hot reload
  ./install.sh --docker --backend rocm  # Docker with ROCm
  ./install.sh --skip-frontend          # Only rebuild Python sidecar
EOF
}

# Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --backend)
            BACKEND="$2"
            shift 2
            ;;
        --dev)
            DEV_MODE=true
            shift
            ;;
        --docker)
            USE_DOCKER=true
            shift
            ;;
        --skip-prereqs)
            SKIP_PREREQS=true
            shift
            ;;
        --skip-frontend)
            SKIP_FRONTEND=true
            shift
            ;;
        --skip-sidecar)
            SKIP_SIDECAR=true
            shift
            ;;
        --verbose)
            VERBOSE=true
            shift
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --help)
            show_help
            exit 0
            ;;
        *)
            log_error "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

# Validate backend
if [[ "$BACKEND" != "auto" && "$BACKEND" != "cpu" && "$BACKEND" != "cuda" && "$BACKEND" != "rocm" ]]; then
    log_error "Invalid backend: $BACKEND (must be cpu, cuda, rocm, or auto)"
    exit 1
fi

# Detect OS
detect_os() {
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        if [[ -f /etc/os-release ]]; then
            . /etc/os-release
            OS="linux"
            DISTRO="$ID"
            VERSION="$VERSION_ID"
        else
            OS="linux"
            DISTRO="unknown"
        fi
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        OS="macos"
    elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "cygwin" ]]; then
        OS="windows"
    else
        OS="unknown"
    fi
    log_verbose "Detected OS: $OS ${DISTRO:-} ${VERSION:-}"
}

# Check if command exists
has_cmd() { command -v "$1" >/dev/null 2>&1; }

# Check system prerequisites
check_prereqs() {
    log_info "Checking prerequisites..."

    local missing=()

    # Python + uv
    if ! has_cmd python3 && ! has_cmd python; then
        missing+=("python3")
    fi
    if ! has_cmd uv; then
        missing+=("uv")
    fi

    # Node.js + npm
    if ! has_cmd node; then
        missing+=("node")
    fi
    if ! has_cmd npm; then
        missing+=("npm")
    fi

    # Rust
    if ! has_cmd rustc || ! has_cmd cargo; then
        missing+=("rust")
    fi

    # ffmpeg
    if ! has_cmd ffmpeg; then
        missing+=("ffmpeg")
    fi

    # GPU driver detection
    if [[ "$BACKEND" == "cuda" || "$BACKEND" == "auto" ]]; then
        if has_cmd nvidia-smi; then
            local driver_ver=$(nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>/dev/null | head -1)
            log_verbose "NVIDIA driver: $driver_ver"
        else
            if [[ "$BACKEND" == "cuda" ]]; then
                log_warn "CUDA backend requested but nvidia-smi not found"
            fi
        fi
    fi

    if [[ "$BACKEND" == "rocm" || "$BACKEND" == "auto" ]]; then
        if [[ -f /opt/rocm/.info/version ]]; then
            local rocm_ver=$(cat /opt/rocm/.info/version)
            log_verbose "ROCm version: $rocm_ver"
        else
            if [[ "$BACKEND" == "rocm" ]]; then
                log_warn "ROCm backend requested but /opt/rocm/.info/version not found"
            fi
        fi
    fi

    # Platform-specific packages
    if [[ "$OS" == "linux" && "$SKIP_PREREQS" == false ]]; then
        check_linux_packages missing
    fi

    if [[ ${#missing[@]} -gt 0 ]]; then
        log_warn "Missing prerequisites: ${missing[*]}"
        echo
        show_install_instructions "${missing[@]}"
        echo
        if [[ "$DRY_RUN" == false ]]; then
            read -p "Install missing prerequisites automatically? [y/N] " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                install_prereqs "${missing[@]}"
            else
                log_error "Prerequisites not satisfied. Run with --skip-prereqs to continue anyway."
                exit 1
            fi
        fi
    else
        log_success "All prerequisites satisfied"
    fi
}

check_linux_packages() {
    local -n missing_ref=$1
    case "$DISTRO" in
        ubuntu|debian)
            local pkgs=(build-essential libwebkit2gtk-4.1-dev librsvg2-dev patchelf libssl-dev fuse libayatana-appindicator3-dev)
            for pkg in "${pkgs[@]}"; do
                if ! dpkg -l | grep -q "^ii  $pkg "; then
                    missing_ref+=("$pkg")
                fi
            done
            ;;
        arch|manjaro|cachyos)
            local pkgs=(webkit2gtk-4.1 patchelf fuse2)
            for pkg in "${pkgs[@]}"; do
                if ! pacman -Q "$pkg" >/dev/null 2>&1; then
                    missing_ref+=("$pkg")
                fi
            done
            ;;
        fedora)
            local pkgs=(webkit2gtk4.1-devel patchelf fuse gcc-c++)
            for pkg in "${pkgs[@]}"; do
                if ! rpm -q "$pkg" >/dev/null 2>&1; then
                    missing_ref+=("$pkg")
                fi
            done
            ;;
    esac
}

show_install_instructions() {
    local missing=("$@")
    echo "Install instructions for missing packages:"
    for pkg in "${missing[@]}"; do
        case "$OS" in
            linux)
                case "$DISTRO" in
                    ubuntu|debian)
                        case "$pkg" in
                            python3) echo "  sudo apt install python3.12 python3.12-venv" ;;
                            uv) echo "  curl -fsSL https://astral.sh/uv/install.sh | bash" ;;
                            node) echo "  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.0/install.sh | bash && nvm install 18" ;;
                            rust) echo "  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh" ;;
                            ffmpeg) echo "  sudo apt install ffmpeg" ;;
                            *) echo "  sudo apt install $pkg" ;;
                        esac
                        ;;
                    arch|manjaro|cachyos)
                        case "$pkg" in
                            python3) echo "  sudo pacman -S python" ;;
                            uv) echo "  curl -fsSL https://astral.sh/uv/install.sh | bash" ;;
                            node) echo "  sudo pacman -S nodejs npm" ;;
                            rust) echo "  sudo pacman -S rust" ;;
                            ffmpeg) echo "  sudo pacman -S ffmpeg" ;;
                            *) echo "  sudo pacman -S $pkg" ;;
                        esac
                        ;;
                    fedora)
                        case "$pkg" in
                            python3) echo "  sudo dnf install python3.12" ;;
                            uv) echo "  curl -fsSL https://astral.sh/uv/install.sh | bash" ;;
                            node) echo "  sudo dnf install nodejs" ;;
                            rust) echo "  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh" ;;
                            ffmpeg) echo "  sudo dnf install ffmpeg" ;;
                            *) echo "  sudo dnf install $pkg" ;;
                        esac
                        ;;
                esac
                ;;
            macos)
                case "$pkg" in
                    python3) echo "  brew install python@3.12" ;;
                    uv) echo "  brew install uv" ;;
                    node) echo "  brew install node" ;;
                    rust) echo "  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh" ;;
                    ffmpeg) echo "  brew install ffmpeg" ;;
                esac
                ;;
            windows)
                case "$pkg" in
                    python3) echo "  winget install Python.Python.3.12" ;;
                    uv) echo "  irm https://astral.sh/uv/install.ps1 | iex" ;;
                    node) echo "  winget install nvm-windows && nvm install 18 && nvm use 18" ;;
                    rust) echo "  winget install Rustlang.Rustup" ;;
                    ffmpeg) echo "  Download from ffmpeg.org and add to PATH" ;;
                esac
                ;;
        esac
    done
}

install_prereqs() {
    local missing=("$@")
    for pkg in "${missing[@]}"; do
        log_info "Installing $pkg..."
        case "$OS" in
            linux)
                case "$DISTRO" in
                    ubuntu|debian)
                        case "$pkg" in
                            python3) run "sudo apt update && sudo apt install -y python3.12 python3.12-venv" ;;
                            uv) run "curl -fsSL https://astral.sh/uv/install.sh | bash" ;;
                            node) run "curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.0/install.sh | bash && export NVM_DIR=\"\$HOME/.nvm\" && [ -s \"\$NVM_DIR/nvm.sh\" ] && \. \"\$NVM_DIR/nvm.sh\" && nvm install 18" ;;
                            rust) run "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y" ;;
                            ffmpeg) run "sudo apt update && sudo apt install -y ffmpeg" ;;
                            *) run "sudo apt update && sudo apt install -y $pkg" ;;
                        esac
                        ;;
                    arch|manjaro|cachyos)
                        case "$pkg" in
                            python3) run "sudo pacman -S --noconfirm python" ;;
                            uv) run "curl -fsSL https://astral.sh/uv/install.sh | bash" ;;
                            node) run "sudo pacman -S --noconfirm nodejs npm" ;;
                            rust) run "sudo pacman -S --noconfirm rust" ;;
                            ffmpeg) run "sudo pacman -S --noconfirm ffmpeg" ;;
                            *) run "sudo pacman -S --noconfirm $pkg" ;;
                        esac
                        ;;
                    fedora)
                        case "$pkg" in
                            python3) run "sudo dnf install -y python3.12" ;;
                            uv) run "curl -fsSL https://astral.sh/uv/install.sh | bash" ;;
                            node) run "sudo dnf install -y nodejs" ;;
                            rust) run "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y" ;;
                            ffmpeg) run "sudo dnf install -y ffmpeg" ;;
                            *) run "sudo dnf install -y $pkg" ;;
                        esac
                        ;;
                esac
                ;;
            macos)
                case "$pkg" in
                    python3) run "brew install python@3.12" ;;
                    uv) run "brew install uv" ;;
                    node) run "brew install node" ;;
                    rust) run "curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y" ;;
                    ffmpeg) run "brew install ffmpeg" ;;
                esac
                ;;
        esac
    done
}

# Auto-detect backend
detect_backend() {
    if [[ "$BACKEND" != "auto" ]]; then
        log_verbose "Backend forced to: $BACKEND"
        return
    fi

    if has_cmd nvidia-smi; then
        BACKEND="cuda"
        log_info "Auto-detected CUDA backend"
    elif [[ -f /opt/rocm/.info/version ]]; then
        BACKEND="rocm"
        log_info "Auto-detected ROCm backend"
    else
        BACKEND="cpu"
        log_info "No GPU detected, using CPU backend"
    fi
}

# Build Python environment
build_python_env() {
    if [[ "$SKIP_SIDECAR" == true ]]; then
        log_info "Skipping Python sidecar build (--skip-sidecar)"
        return
    fi

    log_info "Building Python environment (backend: $BACKEND)..."
    run "cd \"$SCRIPT_DIR\" && ./envs/build.sh --backend $BACKEND"
}

# Build frontend + Tauri
build_frontend() {
    if [[ "$SKIP_FRONTEND" == true ]]; then
        log_info "Skipping frontend build (--skip-frontend)"
        return
    fi

    if [[ "$DEV_MODE" == true ]]; then
        log_info "Building frontend + Tauri (dev mode)..."
        run "cd \"$SCRIPT_DIR\" && ./scripts/build.sh dev"
    else
        log_info "Building frontend + Tauri (release)..."
        run "cd \"$SCRIPT_DIR\" && ./scripts/build.sh all"
    fi
}

# Docker build
build_docker() {
    log_info "Building with Docker (backend: $BACKEND)..."
    case "$BACKEND" in
        cuda)
            run "cd \"$SCRIPT_DIR\" && docker build -f envs/docker/Dockerfile.cuda -t sr-tuner:cuda ."
            ;;
        rocm)
            run "cd \"$SCRIPT_DIR\" && docker build -f envs/docker/Dockerfile.rocm -t sr-tuner:rocm ."
            ;;
        cpu)
            log_error "Docker CPU backend not configured. Use native install with --backend cpu."
            exit 1
            ;;
    esac
    log_success "Docker image built: sr-tuner:$BACKEND"
}

# Verify installation
verify_install() {
    log_info "Verifying installation..."

    if [[ "$USE_DOCKER" == true ]]; then
        log_info "Docker build complete. Run with: docker run --gpus all -p 8765:8765 sr-tuner:$BACKEND"
        return
    fi

    # Check CLI
    if has_cmd srengine; then
        log_success "srengine CLI found"
        run "srengine --help | head -5"
    else
        log_warn "srengine not in PATH. Try: source ~/.bashrc (or restart shell)"
    fi

    # Check workspace
    if [[ -f "$SCRIPT_DIR/src/sr_engine/cli/main.py" ]]; then
        run "cd \"$SCRIPT_DIR\" && uv run python -m sr_engine.cli.main --help | head -5"
    fi
}

# Main
main() {
    echo -e "${BLUE}╔══════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║     SR Tuner Unified Installer      ║${NC}"
    echo -e "${BLUE}╚══════════════════════════════════════╝${NC}"
    echo

    detect_os

    if [[ "$OS" == "windows" ]]; then
        log_error "This script is for Linux/macOS. Use install.ps1 on Windows."
        exit 1
    fi

    if [[ "$USE_DOCKER" == true ]]; then
        detect_backend
        build_docker
        verify_install
        return
    fi

    if [[ "$SKIP_PREREQS" == false ]]; then
        check_prereqs
    else
        log_info "Skipping prerequisite checks (--skip-prereqs)"
    fi

    detect_backend
    build_python_env

    # Verify build prerequisites (installs cargo-tauri if missing)
    log_info "Checking build prerequisites..."
    run "cd \"$SCRIPT_DIR\" && ./scripts/build.sh check"

    build_frontend
    verify_install

    echo
    log_success "Installation complete!"
    echo
    echo "Next steps:"
    echo "  srengine dataset build --input video.mp4 --out ./datasets/my_set"
    echo "  srengine train run --model rrdb_esrgan --dataset ./datasets/my_set"
    echo "  srengine infer run --model checkpoints/model.pth --input input.png --output output.png"
    echo "  srengine serve start   # API server on :8765 (for desktop GUI)"
    echo
    echo "Dev mode:  ./scripts/build.sh dev"
    echo "Full docs: https://github.com/ttaloumtzis/sr-tuner/blob/main/docs/"
}

main "$@"