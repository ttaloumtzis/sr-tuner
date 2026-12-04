<#
.SYNOPSIS
    Unified installer for SR Tuner (Windows PowerShell)

.DESCRIPTION
    Installs SR Tuner with automatic prerequisite detection and platform-specific setup.

.PARAMETER Backend
    GPU backend: cpu, cuda, rocm, or auto (default: auto)

.PARAMETER Dev
    Build dev mode (hot reload) instead of release

.PARAMETER Docker
    Use Docker instead of native install

.PARAMETER SkipPrereqs
    Skip system package checks

.PARAMETER SkipFrontend
    Skip frontend/Tauri build

.PARAMETER SkipSidecar
    Skip Python sidecar build

.PARAMETER Verbose
    Verbose output

.PARAMETER DryRun
    Print commands without executing

.EXAMPLE
    .\install.ps1

.EXAMPLE
    .\install.ps1 -Backend cuda

.EXAMPLE
    .\install.ps1 -Dev

.EXAMPLE
    .\install.ps1 -Docker -Backend rocm
#>

[CmdletBinding()]
param(
    [ValidateSet('auto', 'cpu', 'cuda', 'rocm')]
    [string]$Backend = 'cpu',

    [switch]$Dev,

    [switch]$Docker,

    [switch]$SkipPrereqs,

    [switch]$SkipFrontend,

    [switch]$SkipSidecar,

    [switch]$Verbose,

    [switch]$DryRun
)

# Colors
$Red = [ConsoleColor]::Red
$Green = [ConsoleColor]::Green
$Yellow = [ConsoleColor]::Yellow
$Blue = [ConsoleColor]::Cyan
$Gray = [ConsoleColor]::DarkGray

function Write-Info { param([string]$Msg) Write-Host "[INFO] $Msg" -ForegroundColor $Blue }
function Write-Success { param([string]$Msg) Write-Host "[OK] $Msg" -ForegroundColor $Green }
function Write-Warn { param([string]$Msg) Write-Host "[WARN] $Msg" -ForegroundColor $Yellow }
function Write-ErrorMsg { param([string]$Msg) Write-Host "[ERROR] $Msg" -ForegroundColor $Red }
function Write-VerboseMsg { param([string]$Msg) if ($Verbose) { Write-Host "[DEBUG] $Msg" -ForegroundColor $Gray } }

function Invoke-Cmd {
    param([string]$Command)
    if ($DryRun) {
        Write-Host "[DRY-RUN] $Command" -ForegroundColor $Yellow
    } else {
        Write-VerboseMsg "Running: $Command"
        Invoke-Expression $Command
    }
}

function Check-Command {
    param([string]$Name, [string]$Cmd = $null)
    $checkCmd = if ($Cmd) { $Cmd } else { $Name }
    $found = Get-Command $checkCmd -ErrorAction SilentlyContinue
    return $found -ne $null
}

function Get-PackageManager {
    if (Check-Command 'winget') { return 'winget' }
    if (Check-Command 'choco') { return 'choco' }
    if (Check-Command 'scoop') { return 'scoop' }
    return $null
}

function Install-Package {
    param([string]$Name, [string]$WingetId = $null, [string]$ChocoId = $null, [string]$ScoopId = $null)
    $pm = Get-PackageManager
    if (-not $pm) {
        Write-ErrorMsg "No supported package manager found (winget, choco, or scoop required)"
        exit 1
    }
    Write-Info "Installing $Name via $pm..."
    switch ($pm) {
        'winget' { $id = if ($WingetId) { $WingetId } else { $Name }; Invoke-Cmd "winget install --id $id --accept-source-agreements --accept-package-agreements" }
        'choco' { $id = if ($ChocoId) { $ChocoId } else { $Name }; Invoke-Cmd "choco install $id -y" }
        'scoop' { $id = if ($ScoopId) { $ScoopId } else { $Name }; Invoke-Cmd "scoop install $id" }
    }
}

# Main
Write-Host "╔══════════════════════════════════════╗" -ForegroundColor $Blue
Write-Host "║     SR Tuner Unified Installer      ║" -ForegroundColor $Blue
Write-Host "╚══════════════════════════════════════╝" -ForegroundColor $Blue
Write-Host ""

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition

# Check prerequisites
if (-not $SkipPrereqs) {
    Write-Info "Checking prerequisites..."
    $missing = @()

    # Python
    if (-not (Check-Command 'python' -Cmd 'python.exe') -and -not (Check-Command 'python3')) {
        $missing += 'python'
    }

    # uv
    if (-not (Check-Command 'uv')) {
        $missing += 'uv'
    }

    # Node.js
    if (-not (Check-Command 'node')) {
        $missing += 'node'
    }

    # npm
    if (-not (Check-Command 'npm')) {
        $missing += 'npm'
    }

    # Rust
    if (-not (Check-Command 'rustc') -or -not (Check-Command 'cargo')) {
        $missing += 'rust'
    }

    # ffmpeg
    if (-not (Check-Command 'ffmpeg')) {
        $missing += 'ffmpeg'
    }

    # GPU detection
    if ($Backend -eq 'cuda' -or $Backend -eq 'auto') {
        if (Check-Command 'nvidia-smi') {
            $driver = nvidia-smi --query-gpu=driver_version --format=csv,noheader 2>$null | Select-Object -First 1
            Write-VerboseMsg "NVIDIA driver: $driver"
        } elseif ($Backend -eq 'cuda') {
            Write-Warn "CUDA backend requested but nvidia-smi not found"
        }
    }

    if ($Backend -eq 'rocm' -or $Backend -eq 'auto') {
        if (Test-Path 'C:\opt\rocm\.info\version') {
            $ver = Get-Content 'C:\opt\rocm\.info\version'
            Write-VerboseMsg "ROCm version: $ver"
        } elseif ($Backend -eq 'rocm') {
            Write-Warn "ROCm backend requested but ROCm not detected"
        }
    }

    if ($missing.Count -gt 0) {
        Write-Warn "Missing prerequisites: $($missing -join ', ')"
        Write-Host ""
        Write-Host "Install instructions:" -ForegroundColor $Yellow
        foreach ($pkg in $missing) {
            switch ($pkg) {
                'python' { Write-Host "  winget install Python.Python.3.12" }
                'uv' { Write-Host "  irm https://astral.sh/uv/install.ps1 | iex" }
                'node' { Write-Host "  winget install nvm-windows`n  nvm install 18 && nvm use 18" }
                'rust' { Write-Host "  winget install Rustlang.Rustup" }
                'ffmpeg' { Write-Host "  Download from ffmpeg.org and add to PATH" }
            }
        }
        Write-Host ""
        $reply = Read-Host "Install missing prerequisites automatically? [y/N]"
        if ($reply -match '^[Yy]$') {
            foreach ($pkg in $missing) {
                switch ($pkg) {
                    'python' { Install-Package 'Python' -WingetId 'Python.Python.3.12' }
                    'uv' { Invoke-Cmd "irm https://astral.sh/uv/install.ps1 | iex" }
                    'node' {
                        Install-Package 'nvm-windows' -WingetId 'CoreyButler.NVMforWindows'
                        Invoke-Cmd "nvm install 18"
                        Invoke-Cmd "nvm use 18"
                    }
                    'rust' { Install-Package 'Rust' -WingetId 'Rustlang.Rustup' }
                    'ffmpeg' { Write-Warn "Please install ffmpeg manually from ffmpeg.org and add to PATH" }
                }
            }
            Write-Host ""
            Write-Warn "Please restart PowerShell for PATH changes to take effect, then re-run install.ps1"
            exit 0
        } else {
            Write-ErrorMsg "Prerequisites not satisfied. Use -SkipPrereqs to continue anyway."
            exit 1
        }
    } else {
        Write-Success "All prerequisites satisfied"
    }
} else {
    Write-Info "Skipping prerequisite checks (-SkipPrereqs)"
}

# Auto-detect backend
if ($Backend -eq 'auto') {
    if (Check-Command 'nvidia-smi') {
        $Backend = 'cuda'
        Write-Info "Auto-detected CUDA backend"
    } elseif (Test-Path 'C:\opt\rocm\.info\version') {
        $Backend = 'rocm'
        Write-Info "Auto-detected ROCm backend"
    } else {
        $Backend = 'cpu'
        Write-Info "No GPU detected, using CPU backend"
    }
}

# Docker build
if ($Docker) {
    Write-Info "Building with Docker (backend: $Backend)..."
    switch ($Backend) {
        'cuda' { Invoke-Cmd "docker build -f envs/docker/Dockerfile.cuda -t sr-tuner:cuda ." }
        'rocm' { Invoke-Cmd "docker build -f envs/docker/Dockerfile.rocm -t sr-tuner:rocm ." }
        'cpu' { Write-ErrorMsg "Docker CPU backend not configured. Use native install with -Backend cpu."; exit 1 }
    }
    Write-Success "Docker image built: sr-tuner:$Backend"
    Write-Host "Run with: docker run --gpus all -p 8765:8765 sr-tuner:$Backend"
    exit 0
}

# Build Python environment
if (-not $SkipSidecar) {
    Write-Info "Building Python environment (backend: $Backend)..."
    Invoke-Cmd "cd '$ScriptDir'; ./envs/build.ps1 -Backend $Backend"
} else {
    Write-Info "Skipping Python sidecar build (-SkipSidecar)"
}

# Verify build prerequisites (installs cargo-tauri if missing)
Write-Info "Checking build prerequisites..."
Invoke-Cmd "cd '$ScriptDir'; ./scripts/build.ps1 check"

# Build frontend + Tauri
if (-not $SkipFrontend) {
    if ($Dev) {
        Write-Info "Building frontend + Tauri (dev mode)..."
        Invoke-Cmd "cd '$ScriptDir'; ./scripts/build.ps1 dev"
    } else {
        Write-Info "Building frontend + Tauri (release)..."
        Invoke-Cmd "cd '$ScriptDir'; ./scripts/build.ps1 all"
    }
} else {
    Write-Info "Skipping frontend build (-SkipFrontend)"
}

# Verify
Write-Info "Verifying installation..."
if (Check-Command 'srengine') {
    Write-Success "srengine CLI found"
    Invoke-Cmd "srengine --help | Select-Object -First 5"
} else {
    Write-Warn "srengine not in PATH. Restart PowerShell or run: .\.venv\Scripts\Activate.ps1"
}

Write-Host ""
Write-Success "Installation complete!"
Write-Host ""
Write-Host "Next steps:" -ForegroundColor $Blue
Write-Host "  srengine dataset build --input video.mp4 --out ./datasets/my_set"
Write-Host "  srengine train run --model rrdb_esrgan --dataset ./datasets/my_set"
Write-Host "  srengine infer run --model checkpoints/model.pth --input input.png --output output.png"
Write-Host "  srengine serve start   # API server on :8765 (for desktop GUI)"
Write-Host ""
Write-Host "Dev mode:  .\scripts\build.ps1 dev"
Write-Host "Full docs: https://github.com/ttaloumtzis/sr-tuner/blob/main/docs/"