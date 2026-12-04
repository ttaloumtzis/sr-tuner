import asyncio
import json
import logging
import threading
import time

log = logging.getLogger(__name__)

_MAX_QUEUE = 1000  # Reduced from 10000 to bound memory
_OVERFLOW_LOG_INTERVAL = 60.0  # Log overflow warning at most once per 60s per job


class SSEEventManager:
    """Per-job event bus for SSE streaming.

    Thread-safe ``publish()`` from background workers, async ``subscribe()``
    for FastAPI SSE endpoints.
    """

    def __init__(self) -> None:
        self._queues: dict[str, asyncio.Queue] = {}
        self._queue_to_job: dict[asyncio.Queue, str] = {}  # Reverse index for O(1) job_id lookup
        self._overflow_counts: dict[str, int] = {}
        self._last_overflow_log: dict[str, float] = {}
        self._lock = threading.Lock()
        self._loop: asyncio.AbstractEventLoop | None = None

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        """Remember the server loop so worker threads can publish safely."""
        self._loop = loop

    def _get_or_create(self, job_id: str) -> asyncio.Queue:
        with self._lock:
            if job_id not in self._queues:
                q = asyncio.Queue(maxsize=_MAX_QUEUE)
                self._queues[job_id] = q
                self._queue_to_job[q] = job_id
            return self._queues[job_id]

    def _enqueue(self, q: asyncio.Queue, event: dict | None) -> None:
        try:
            q.put_nowait(event)
        except asyncio.QueueFull:
            # Drop oldest event to make room
            try:
                q.get_nowait()
            except asyncio.QueueEmpty:
                pass
            q.put_nowait(event)
            # Track overflow for logging (O(1) via reverse index)
            job_id = self._queue_to_job.get(q)
            if job_id:
                self._overflow_counts[job_id] = self._overflow_counts.get(job_id, 0) + 1

    def _schedule_drop(self, job_id: str) -> None:
        self._loop.call_later(5.0, self._drop, job_id)

    def _drop(self, job_id: str) -> None:
        with self._lock:
            q = self._queues.pop(job_id, None)
            if q:
                self._queue_to_job.pop(q, None)
            self._overflow_counts.pop(job_id, None)
            self._last_overflow_log.pop(job_id, None)

    def publish(self, job_id: str, event: dict | None) -> None:
        """Push an event to the job's queue from any thread."""
        q = self._get_or_create(job_id)
        if self._loop is not None and self._loop.is_running():
            self._loop.call_soon_threadsafe(self._enqueue, q, event)
            if event is None:
                self._loop.call_soon_threadsafe(self._schedule_drop, job_id)
        else:
            self._enqueue(q, event)

        # Log overflow warning (rate-limited)
        if job_id in self._overflow_counts:
            count = self._overflow_counts[job_id]
            now = time.time()
            last_log = self._last_overflow_log.get(job_id, 0)
            if now - last_log >= _OVERFLOW_LOG_INTERVAL:
                log.warning("SSE event queue overflow for job %s: %d events dropped (rate limited)", job_id, count)
                self._last_overflow_log[job_id] = now

    async def subscribe(self, job_id: str):
        """Async generator yielding SSE-formatted events for *job_id*.

        Yields ``data: <json>\n\n`` strings.  A ``None`` sentinel signals
        the end of the stream.
        """
        q = self._get_or_create(job_id)
        while True:
            event = await q.get()
            if event is None:
                break
            yield f"data: {json.dumps(event)}\n\n"