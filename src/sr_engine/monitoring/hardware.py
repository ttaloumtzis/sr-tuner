import json
import logging
import shutil
import subprocess
import threading
import time

import psutil

from sr_engine.api.event_manager import SSEEventManager

log = logging.getLogger(__name__)

# Default poll interval for subprocess fallback (seconds)
_POLL_INTERVAL_SUBPROCESS = 3.0
# Poll interval when using Python bindings (seconds)
_POLL_INTERVAL_BINDINGS = 1.0


def _get_nvidia_smi_path() -> str | None:
    """Get nvidia-smi path, checking each time (not cached) for testability."""
    return shutil.which("nvidia-smi")


def _get_rocm_smi_path() -> str | None:
    """Get rocm-smi path, checking each time (not cached) for testability."""
    return shutil.which("rocm-smi")


def _pynvml_available() -> bool:
    """Check if pynvml is available, checking each time for testability."""
    try:
        import pynvml
        pynvml.nvmlInit()
        return True
    except Exception:
        return False


def _get_gpu_stats_pynvml() -> tuple[float | None, float | None, float | None, float | None]:
    """Query GPU stats using pynvml (NVIDIA)."""
    if not _pynvml_available():
        return None, None, None, None
    try:
        import pynvml
        handle = pynvml.nvmlDeviceGetHandleByIndex(0)
        # Utilization
        util = pynvml.nvmlDeviceGetUtilizationRates(handle)
        util_percent = float(util.gpu)
        # Memory
        mem = pynvml.nvmlDeviceGetMemoryInfo(handle)
        vram_used_gb = mem.used / (1024 ** 3)
        vram_total_gb = mem.total / (1024 ** 3)
        # Temperature
        temp = pynvml.nvmlDeviceGetTemperature(handle, pynvml.NVML_TEMPERATURE_GPU)
        temp_c = float(temp)
        return util_percent, vram_used_gb, vram_total_gb, temp_c
    except Exception:
        log.debug("pynvml query failed", exc_info=True)
        return None, None, None, None


def _get_gpu_stats_nvidia_smi() -> tuple[float | None, float | None, float | None, float | None]:
    """Query GPU stats using nvidia-smi subprocess."""
    nvidia_smi = _get_nvidia_smi_path()
    if not nvidia_smi:
        return None, None, None, None
    try:
        result = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=2,
        )
        if result.returncode == 0 and result.stdout.strip():
            line = result.stdout.strip().splitlines()[0]
            parts = [p.strip().replace(",", ".") for p in line.split(", ")]
            if len(parts) >= 4:
                util = float(parts[0])
                vram_used = float(parts[1]) / 1024.0
                vram_total = float(parts[2]) / 1024.0
                temp = float(parts[3])
                return util, vram_used, vram_total, temp
    except (FileNotFoundError, ValueError, subprocess.TimeoutExpired, OSError):
        log.debug("nvidia-smi query failed", exc_info=True)
    return None, None, None, None


def _get_gpu_stats_rocm_smi() -> tuple[float | None, float | None, float | None, float | None]:
    """Query GPU stats using rocm-smi subprocess."""
    rocm_smi = _get_rocm_smi_path()
    if not rocm_smi:
        return None, None, None, None
    try:
        result = subprocess.run(
            ["rocm-smi", "--showtemp", "--showuse", "--showmeminfo", "vram", "--json"],
            capture_output=True,
            text=True,
            timeout=2,
        )
        if result.returncode == 0 and result.stdout.strip():
            data = json.loads(result.stdout)
            card = data.get("card0", {})

            def _val(key: str) -> str:
                k = next((k for k in card if k.lower() == key.lower()), "")
                return str(card.get(k, "")).strip()

            def _num(s: str) -> float:
                cleaned = "".join(c for c in s if c.isdigit() or c in ".-")
                return float(cleaned) if cleaned else 0.0

            util_str = _val("GPU use (%)")
            util = _num(util_str)

            vram_bytes = _num(_val("VRAM Total Used Memory (B)"))
            vram_total_bytes = _num(_val("VRAM Total Memory (B)"))

            temp_str = _val("Temperature (Sensor edge) (C)")
            temp = _num(temp_str)

            return util, vram_bytes / 1e9, vram_total_bytes / 1e9, temp
    except (json.JSONDecodeError, KeyError, ValueError, subprocess.TimeoutExpired, OSError):
        log.debug("rocm-smi query failed", exc_info=True)
    return None, None, None, None


def _get_gpu_stats() -> tuple[float | None, float | None, float | None, float | None]:
    """Query GPU stats — tries Python bindings first, then subprocess fallback.

    Returns:
        ``(util_percent, vram_used_gb, vram_total_gb, temp_c)``.
        All ``None`` if no GPU is detected.
    """
    # Try Python bindings first (fast, no subprocess overhead)
    if _pynvml_available():
        util, used, total, temp = _get_gpu_stats_pynvml()
        if util is not None:
            return util, used, total, temp

    # Fallback to nvidia-smi subprocess
    nvidia_smi = _get_nvidia_smi_path()
    if nvidia_smi:
        util, used, total, temp = _get_gpu_stats_nvidia_smi()
        if util is not None:
            return util, used, total, temp

    # Fallback to rocm-smi subprocess
    rocm_smi = _get_rocm_smi_path()
    if rocm_smi:
        return _get_gpu_stats_rocm_smi()

    return None, None, None, None


class HardwareMonitor:
    """Background thread that periodically polls GPU/CPU/RAM and publishes
    ``hardware`` events to the job's SSE event stream."""

    def __init__(self, events: SSEEventManager, job_id: str) -> None:
        self._events = events
        self._job_id = job_id
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        # Choose poll interval based on available monitoring method
        self._poll_interval = _POLL_INTERVAL_BINDINGS if _pynvml_available() else _POLL_INTERVAL_SUBPROCESS

    def start(self) -> None:
        if self._thread is not None:
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, daemon=True, name="hw-monitor")
        self._thread.start()
        log.info("HardwareMonitor started for job %s (interval=%.1fs)", self._job_id, self._poll_interval)

    def stop(self) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=5)
            self._thread = None
        log.info("HardwareMonitor stopped for job %s", self._job_id)

    def _run(self) -> None:
        while not self._stop.wait(self._poll_interval):
            try:
                event = self._poll()
                self._events.publish(self._job_id, event)
            except Exception:
                log.warning("HardwareMonitor poll error", exc_info=True)

    @staticmethod
    def _poll() -> dict:
        cpu_percent = psutil.cpu_percent(interval=0)
        mem = psutil.virtual_memory()
        ram_used_gb = round(mem.used / (1024**3), 1)
        ram_total_gb = round(mem.total / (1024**3), 1)

        gpu_util, vram_used_gb, vram_total_gb, temp_c = _get_gpu_stats()

        return {
            "type": "hardware",
            "cpu_percent": cpu_percent,
            "ram_used_gb": ram_used_gb,
            "ram_total_gb": ram_total_gb,
            "gpu_util_percent": gpu_util,
            "vram_used_gb": vram_used_gb,
            "vram_total_gb": vram_total_gb,
            "temp_c": temp_c,
        }