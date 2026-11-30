from copy import deepcopy
import threading
import time
from typing import Generic, TypeVar

T = TypeVar("T")


class TTLCache(Generic[T]):
    """Thread-safe bounded TTL cache safe across event-loop and worker-thread lookups."""

    def __init__(self, ttl_seconds: float = 300.0, max_size: int = 128) -> None:
        self._ttl = ttl_seconds
        self._max_size = max_size
        self._data: dict[str, tuple[float, T]] = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> T | None:
        with self._lock:
            entry = self._data.get(key)
            if entry is None:
                return None
            ts, val = entry
            if time.time() - ts < self._ttl:
                return deepcopy(val)
            del self._data[key]
            return None

    def set(self, key: str, val: T) -> None:
        with self._lock:
            if len(self._data) >= self._max_size and key not in self._data:
                oldest_k = min(self._data.keys(), key=lambda k: self._data[k][0])
                del self._data[oldest_k]
            self._data[key] = (time.time(), deepcopy(val))

    def clear(self) -> None:
        with self._lock:
            self._data.clear()
