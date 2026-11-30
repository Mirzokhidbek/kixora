import asyncio
from collections import OrderedDict


class LockManager:
    """Manages bounded per-thread asyncio.Lock instances with idle LRU eviction."""

    def __init__(self, max_locks: int = 2048) -> None:
        self._locks: OrderedDict[str, asyncio.Lock] = OrderedDict()
        self._max_locks = max_locks
        self._guard = asyncio.Lock()

    async def get_lock(self, thread_id: str) -> asyncio.Lock:
        """Retrieves or creates an asyncio.Lock dedicated to the given thread_id."""
        async with self._guard:
            if thread_id in self._locks:
                self._locks.move_to_end(thread_id)
                return self._locks[thread_id]

            if len(self._locks) >= self._max_locks:
                for candidate_id in list(self._locks.keys()):
                    if not self._locks[candidate_id].locked():
                        del self._locks[candidate_id]
                        break

            lock = asyncio.Lock()
            self._locks[thread_id] = lock
            return lock


# Process-wide instance for default usage and backward compatibility
_default_lock_manager = LockManager()


async def get_thread_lock(thread_id: str) -> asyncio.Lock:
    """Provides a dedicated asyncio.Lock per thread_id to serialize concurrent turns."""
    return await _default_lock_manager.get_lock(thread_id)
