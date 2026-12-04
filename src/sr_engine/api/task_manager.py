import logging
import multiprocessing
import threading
import time
from dataclasses import dataclass, field
from uuid import uuid4

log = logging.getLogger(__name__)


_subprocess_cancel_events: dict[str, multiprocessing.Event] = {}


def register_subprocess_cancel_event(job_id: str, event: multiprocessing.Event) -> None:
    _subprocess_cancel_events[job_id] = event


def signal_subprocess_cancel(job_id: str) -> None:
    event = _subprocess_cancel_events.get(job_id)
    if event:
        event.set()


def unregister_subprocess_cancel_event(job_id: str) -> None:
    _subprocess_cancel_events.pop(job_id, None)


def _now() -> float:
    """Monotonic timestamp for internal deadline/age calculations.

    Use time.monotonic() which is immune to system clock changes.
    """
    return time.monotonic()


@dataclass
class TaskRecord:
    job_id: str
    job_type: str
    status: str = "pending"
    created_at: float = 0.0
    started_at: float | None = None
    completed_at: float | None = None
    error: str | None = None
    result: dict | None = None
    params: dict | None = None
    cancel_event: threading.Event = field(default_factory=threading.Event)


_training_mutex = threading.Lock()


def acquire_training_slot() -> bool:
    return _training_mutex.acquire(blocking=False)


def release_training_slot() -> None:
    _training_mutex.release()


class BackgroundTaskManager:
    """Registry for long-running background operations.

    Provides job creation, status tracking, cancellation, and cleanup.
    """

    def __init__(self) -> None:
        self._tasks: dict[str, TaskRecord] = {}
        self._lock = threading.Lock()
        self._cleanup_thread: threading.Thread | None = None
        self._stop_cleanup = threading.Event()
        self._start_cleanup_thread()

    def _start_cleanup_thread(self) -> None:
        """Start background thread for periodic cleanup."""
        if self._cleanup_thread is not None:
            return
        self._stop_cleanup.clear()
        self._cleanup_thread = threading.Thread(
            target=self._cleanup_loop,
            daemon=True,
            name="task-cleanup",
        )
        self._cleanup_thread.start()

    def _cleanup_loop(self) -> None:
        """Periodically clean up old tasks."""
        while not self._stop_cleanup.wait(3600):  # Run every hour
            try:
                self.cleanup_old(max_age_hours=24, max_tasks=1000)
            except Exception:
                log.exception("Background task cleanup failed")

    def stop_cleanup_thread(self) -> None:
        """Stop the background cleanup thread."""
        self._stop_cleanup.set()
        if self._cleanup_thread is not None:
            self._cleanup_thread.join(timeout=5)
            self._cleanup_thread = None

    def create_job(self, job_type: str, params: dict | None = None) -> str:
        # Drop old terminal records before creating a new one.
        # Must be called before acquiring the lock to avoid re-entering.
        self.cleanup_old(max_tasks=1000)
        job_id = f"{job_type}_{int(_now())}_{uuid4().hex[:8]}"
        with self._lock:
            self._tasks[job_id] = TaskRecord(
                job_id=job_id,
                job_type=job_type,
                status="pending",
                created_at=_now(),
                params=params,
            )
        return job_id

    def start_job(self, job_id: str) -> None:
        with self._lock:
            rec = self._tasks.get(job_id)
            if rec:
                rec.status = "running"
                rec.started_at = _now()

    def complete_job(self, job_id: str, result: dict | None = None) -> None:
        with self._lock:
            rec = self._tasks.get(job_id)
            if rec:
                rec.status = "completed"
                rec.completed_at = _now()
                rec.result = result

    def fail_job(self, job_id: str, error: str) -> None:
        with self._lock:
            rec = self._tasks.get(job_id)
            if rec:
                rec.status = "failed"
                rec.completed_at = _now()
                rec.error = error

    def cancel_job(self, job_id: str) -> bool:
        with self._lock:
            rec = self._tasks.get(job_id)
            if not rec:
                return False
            if rec.status in ("completed", "failed", "cancelled"):
                return True
            rec.cancel_event.set()
            rec.status = "cancelled"
            rec.completed_at = _now()
        return True

    def get_job(self, job_id: str) -> TaskRecord | None:
        with self._lock:
            return self._tasks.get(job_id)

    def list_jobs(self) -> list[TaskRecord]:
        with self._lock:
            return list(self._tasks.values())

    def cleanup_old(self, max_age_hours: int = 24, max_tasks: int = 1000) -> None:
        cutoff = _now() - max_age_hours * 3600
        with self._lock:
            # First, remove old tasks
            self._tasks = {
                k: v for k, v in self._tasks.items()
                if v.created_at > cutoff
            }
            # Then enforce max task count by removing oldest
            if len(self._tasks) > max_tasks:
                # Sort by created_at ascending (oldest first)
                sorted_tasks = sorted(self._tasks.items(), key=lambda kv: kv[1].created_at)
                # Keep only the newest max_tasks
                self._tasks = dict(sorted_tasks[-max_tasks:])