import asyncio
import json
import logging
import threading

log = logging.getLogger(__name__)

_MAX_QUEUE = 1000


class SSEEventManager:
    """Per-job event bus for SSE streaming.

    Thread-safe ``publish()`` from background workers, async ``subscribe()``
    for FastAPI SSE endpoints.
    """

    def __init__(self) -> None:
        self._queues: dict[str, asyncio.Queue] = {}
        self._lock = threading.Lock()
        self._loop: asyncio.AbstractEventLoop | None = None

    def bind_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        """Remember the server loop so worker threads can publish safely."""
        self._loop = loop

    def _get_or_create(self, job_id: str) -> asyncio.Queue:
        with self._lock:
            if job_id not in self._queues:
                self._queues[job_id] = asyncio.Queue(maxsize=_MAX_QUEUE)
            return self._queues[job_id]

    def _enqueue(self, q: asyncio.Queue, event: dict | None) -> None:
        try:
            q.put_nowait(event)
        except asyncio.QueueFull:
            try:
                q.get_nowait()
            except asyncio.QueueEmpty:
                pass
            q.put_nowait(event)

    def _schedule_drop(self, job_id: str) -> None:
        self._loop.call_later(5.0, self._drop, job_id)

    def _drop(self, job_id: str) -> None:
        with self._lock:
            self._queues.pop(job_id, None)

    def publish(self, job_id: str, event: dict | None) -> None:
        """Push an event to the job's queue from any thread."""
        q = self._get_or_create(job_id)
        if self._loop is not None and self._loop.is_running():
            self._loop.call_soon_threadsafe(self._enqueue, q, event)
            if event is None:
                self._loop.call_soon_threadsafe(self._schedule_drop, job_id)
        else:
            self._enqueue(q, event)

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