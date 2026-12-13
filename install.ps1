<#
.SYNOPSIS
    Unified install script for sr-engine (Windows PowerShell)
    Installs all prerequisites and builds the development environment

.DESCRIPTION
    This script installs:
    - System dependencies (via winget/choco)
    - uv (Python package manager)
    - Python 3.12 via uv
    - Node.js 18+ via nvm-windows
    - Rust via rustup
    - Python environment (PyTorch + deps)
    - Frontend npm packages

.PARAMETER Backend
    GPU backend: auto, cpu, cuda, rocm (default: auto)

.PARAMETER SkipSystemDeps
    Skip system dependency installation (default: false)

.PARAMETER NonInteractive
    Run without prompts (default: false)

.EXAMPLE
    .\install.ps1
    .\install.ps1 -Backend cuda
    .\install.ps1 -NonInteractive
#>

[CmdletBinding()]
param(
    [ValidateSet('auto', 'cpu', 'cuda', 'rocm')]
    [string]$Backend = 'auto',

    [switch]$SkipSystemDeps,

    [switch]$NonInteractive
)

$ErrorActionPreference = 'Stop'
$PROJECT_ROOT = Split-Path -Parent $MyInvocation.MyCommand.Definition

# Colors
$RED    = [ConsoleColor]::Red
$GREEN  = [ConsoleColor]::Green
$YELLOW = [ConsoleColor]::Yellow
$BLUE   = [ConsoleColor]::Cyan
$NC     = [ConsoleColor]::Gray

function Log-Info  { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] [INFO] $args" -ForegroundColor $BLUE }
function Log-Ok    { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] [OK]   $args" -ForegroundColor $GREEN }
function Log-Warn  { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] [WARN] $args" -ForegroundColor $YELLOW }
function Log-Error { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] [ERROR] $args" -ForegroundColor $RED }

function Has-Cmd($name) { Get-Command $name -ErrorAction SilentlyContinue }

function Prompt-YN($prompt) {
    if ($NonInteractive) { return $true }
    $response = Read-Host "$prompt [y/N]"
    return $response -imatch '^y$'
}

function Ensure-LongPaths() {
    $path = 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem'
    $prop = 'LongPathsEnabled'
    if ((Get-ItemProperty -Path $path -Name $prop -ErrorAction SilentlyContinue).$prop -ne 1) {
        Log-Warn "Enabling long path support (requires admin, reboot needed)..."
        try {
            Set-ItemProperty -Path $path -Name $prop -Value 1 -Type DWord -Force -ErrorAction Stop
            Log-Ok "LongPathsEnabled set. Reboot required for changes to take effect."
        } catch {
            Log-Warn "Could not set LongPathsEnabled (run as Administrator): $_"
        }
    }
}

function Set-ExecutionPolicyIfNeeded() {
    $policy = Get-ExecutionPolicy -Scope CurrentUser
    if ($policy -ne 'RemoteSigned' -and $policy -ne 'Unrestricted') {
        Log-Info "Setting PowerShell execution policy to RemoteSigned..."
        Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
        Log-Ok "Execution policy updated"
    }
}

function Install-Uv() {
    if (Has-Cmd uv) {
        Log-Ok "uv already installed: $(uv --version)"
        return
    }
    Log-Info "Installing uv..."
    try {
        irm https://astral.sh/uv/install.ps1 | iex
        $env:PATH += ";$env:USERPROFILE\.local\bin"
        [Environment]::SetEnvironmentVariable('PATH', $env:PATH, 'User')
        Log-Ok "uv installed"
    } catch {
        Log-Error "Failed to install uv: $_"
        throw
    }
}

function Install-Python() {
    if (Has-Cmd python -and (python --version) -match '3\.(11|12)') {
        Log-Ok "Python already available: $(python --version)"
        return
    }
    Log-Info "Installing Python 3.12 via uv..."
    try {
        uv python install 3.12
        Log-Ok "Python installed: $(python --version)"
    } catch {
        Log-Error "Failed to install Python: $_"
        throw
    }
}

function Install-Node() {
    if (Has-Cmd node -and [version](node --version).TrimStart('v').Split('.')[0] -ge 18) {
        Log-Ok "Node.js already installed: $(node --version)"
        return
    }
    Log-Info "Installing Node.js 18+ via nvm-windows..."
    try {
        if (-not (Has-Cmd nvm)) {
            if (Has-Cmd winget) {
                winget install nvm-windows --accept-source-agreements --accept-package-agreements
            } elseif (Has-Cmd choco) {
                choco install nvm -y
            } else {
                Log-Error "Neither winget nor choco available. Install nvm-windows manually."
                throw "Missing package manager"
            }
        }
        # Refresh PATH
        $env:PATH = [Environment]::GetEnvironmentVariable('PATH', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('PATH', 'User')
        if (Has-Cmd nvm) {
            nvm install 18
            nvm use 18
            Log-Ok "Node.js installed: $(node --version)"
        } else {
            Log-Warn "nvm not found in PATH after install. Restart shell and re-run."
        }
    } catch {
        Log-Error "Failed to install Node.js: $_"
        throw
    }
}

function Install-Rust() {
    if (Has-Cmd rustc -and (rustc --version).Split(' ')[1] -ge '1.77') {
        Log-Ok "Rust already installed: $(rustc --version)"
        return
    }
    Log-Info "Installing Rust via rustup..."
    try {
        if (Has-Cmd winget) {
            winget install Rustlang.Rustup --accept-source-agreements --accept-package-agreements
        } elseif (Has-Cmd choco) {
            choco install rustup -y
        } else {
            irm https://sh.rustup.rs | iex
        }
        $env:PATH += ";$env:USERPROFILE\.cargo\bin"
        [Environment]::SetEnvironmentVariable('PATH', $env:PATH, 'User')
        # Refresh
        $env:PATH = [Environment]::GetEnvironmentVariable('PATH', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('PATH', 'User')
        if (Has-Cmd rustup) {
            rustup default stable
            Log-Ok "Rust installed: $(rustc --version)"
        } else {
            Log-Warn "rustup not found in PATH after install. Restart shell and re-run."
        }
    } catch {
        Log-Error "Failed to install Rust: $_"
        throw
    }
}

function Install-SystemDeps() {
    Log-Info "Installing system dependencies via winget..."
    $deps = @(
        'Git.Git',
        'FFmpeg.FFmpeg',
        'Microsoft.VisualStudio.2022.BuildTools'  # This is heavy; alternative: manual VS Build Tools
    )
    # For Tauri: WebView2 is built into Windows 10 1803+
    # VS Build Tools is large - suggest manual install instead
    Log-Warn "For Tauri desktop builds, install 'Desktop development with C++' workload from:"
    Log-Warn "  https://visualstudio.microsoft.com/visual-cpp-build-tools/"
    Log-Warn "Or run: winget install Microsoft.VisualStudio.2022.Community --override '--add Microsoft.VisualStudio.Workload.NativeDesktop --quiet'"

    foreach ($dep in $deps) {
        try {
            winget install $dep --accept-source-agreements --accept-package-agreements
        } catch {
            Log-Warn "Could not install $dep via winget: $_"
        }
    }
    Log-Ok "System dependencies processed"
}

function Detect-Backend() {
    if ($Backend -ne 'auto') {
        Log-Info "Using explicit backend: $Backend"
        return
    }
    if (Has-Cmd nvidia-smi) {
        $script:Backend = 'cuda'
        Log-Info "NVIDIA GPU detected → CUDA backend"
    } elseif (Test-Path 'C:\Program Files\AMD\ROCm' -or Has-Cmd rocm-smi) {
        $script:Backend = 'rocm'
        Log-Info "ROCm detected → ROCm backend"
    } else {
        $script:Backend = 'cpu'
        Log-Info "No GPU detected → CPU backend"
    }
}

function Build-PythonEnv() {
    Log-Info "Building Python environment (backend: $Backend)..."
    try {
        Set-Location $PROJECT_ROOT
        .\envs\build.ps1 -Backend $Backend
        Log-Ok "Python environment ready"
    } catch {
        Log-Error "Failed to build Python environment: $_"
        throw
    }
}

function Install-Frontend() {
    Log-Info "Installing frontend dependencies..."
    try {
        Set-Location "$PROJECT_ROOT\frontend"
        npm install
        Log-Ok "Frontend dependencies installed"
    } catch {
        Log-Error "Failed to install frontend dependencies: $_"
        throw
    }
}

function Verify-Install() {
    Log-Info "Verifying installation..."
    Set-Location $PROJECT_ROOT

    if (Test-Path '.venv') {
        Log-Ok ".venv exists"
        try {
            .\.venv\Scripts\Activate.ps1
            python -c "import torch; print(f'PyTorch: {torch.__version__}'); print(f'CUDA available: {torch.cuda.is_available()}')"
        } catch {
            Log-Warn "Could not verify PyTorch: $_"
        }
    } else {
        Log-Warn ".venv not found"
    }

    if (Test-Path 'frontend\node_modules') {
        Log-Ok "Frontend node_modules exists"
    } else {
        Log-Warn "Frontend node_modules not found"
    }

    if (Has-Cmd cargo) {
        try {
            cargo tauri --version
            Log-Ok "Tauri CLI available"
        } catch {
            Log-Warn "Tauri CLI not installed (will be installed on first build)"
        }
    }

    Log-Ok "Installation verification complete"
}

function Print-NextSteps() {
    @"
${GREEN}╔══════════════════════════════════════════════════════════════╗
║                    Installation Complete!                    ║
╚══════════════════════════════════════════════════════════════╝${NC}

Next steps:

  ${BLUE}# Build the desktop app${NC}
  .\scripts\build.ps1              # frontend + Tauri
  .\scripts\build.ps1 dev          # hot-reload dev mode
  .\scripts\build.ps1 all          # clean + full build (with sidecar)

  ${BLUE}# Run CLI commands${NC}
  .\.venv\Scripts\Activate.ps1
  srengine --help
  srengine serve start             # Start API server on :8765

  ${BLUE}# Run tests${NC}
  uv run pytest tests/ -m "unit"

  ${BLUE}# Documentation${NC}
  docs\architecture.md
  docs\frontend.md
  docs\cli-reference.md

${YELLOW}Note:${NC} Restart your PowerShell session to ensure uv, nvm, and cargo
are in your PATH for future sessions.
"@
}

# Main
try {
    Write-Host @"
${BLUE}╔══════════════════════════════════════════════════════════════╗
║              sr-engine Unified Installer (Windows)            ║
║         Super-resolution engine for images & video            ║
╚══════════════════════════════════════════════════════════════╝${NC}

This script will:
  1. Set up PowerShell execution policy & long paths
  2. Install system dependencies (via winget)
  3. Install uv, Python 3.12, Node.js 18+, Rust
  4. Build the Python environment (PyTorch + deps)
  5. Install frontend npm packages

Backend: $Backend
"@

    if (-not $NonInteractive) {
        if (-not (Prompt-YN "Continue?")) {
            Log-Info "Aborted by user"
            exit 0
        }
    }

    Set-ExecutionPolicyIfNeeded
    Ensure-LongPaths

    if (-not $SkipSystemDeps) {
        Install-SystemDeps
    } else {
        Log-Info "Skipping system dependencies (SkipSystemDeps=true)"
    }

    Install-Uv
    Install-Python
    Install-Node
    Install-Rust

    Detect-Backend
    Build-PythonEnv
    Install-Frontend
    Verify-Install
    Print-NextSteps
}
catch {
    Log-Error "Installation failed: $_"
    exit 1
}