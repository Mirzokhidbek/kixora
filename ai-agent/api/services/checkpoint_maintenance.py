from datetime import datetime, timedelta, timezone
import json
import logging
from pathlib import Path
from typing import Any
import uuid

import aiosqlite

logger = logging.getLogger("kixora-ai-checkpoint-maintenance")

_GREGORIAN_EPOCH_OFFSET = 0x01B21DD213814000


def _extract_checkpoint_timestamp(
    checkpoint_id: str,
    cp_type: str | None,
    cp_blob: Any,
    serde: Any,
) -> datetime | None:
    """Extracts UTC creation timestamp from LangGraph checkpoint payload or UUIDv6/v1 ID."""
    if cp_blob is not None:
        try:
            if cp_type in (None, "json") and isinstance(cp_blob, (bytes, str)):
                decoded = cp_blob.decode("utf-8") if isinstance(cp_blob, bytes) else cp_blob
                payload = json.loads(decoded)
            elif serde is not None and cp_type:
                payload = serde.loads_typed((cp_type, cp_blob))
            else:
                payload = None
            if isinstance(payload, dict) and payload.get("ts"):
                dt = datetime.fromisoformat(str(payload["ts"]).replace("Z", "+00:00"))
                return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except Exception:
            pass

    try:
        u = uuid.UUID(str(checkpoint_id))
        if u.version == 6:
            h = u.hex
            t60 = int(h[:12] + h[13:16], 16)
            sec = (t60 - _GREGORIAN_EPOCH_OFFSET) / 1e7
            return datetime.fromtimestamp(sec, tz=timezone.utc)
        if u.version == 1:
            sec = (u.time - _GREGORIAN_EPOCH_OFFSET) / 1e7
            return datetime.fromtimestamp(sec, tz=timezone.utc)
    except Exception:
        pass

    return None


async def prune_stale_guest_checkpoints(db_path: str, ttl_days: int = 7) -> int:
    """
    Deletes expired `guest:...` checkpoints and pending writes older than `ttl_days`.
    Preserves all authenticated `member:...` threads permanently.
    """
    if not db_path or ":memory:" in str(db_path):
        return 0

    path_obj = Path(db_path)
    if not path_obj.exists():
        return 0

    cutoff = datetime.now(timezone.utc) - timedelta(days=max(ttl_days, 0))

    try:
        from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
        serde: Any = JsonPlusSerializer()
    except Exception:
        serde = None

    async with aiosqlite.connect(str(path_obj)) as db:
        await db.execute("PRAGMA busy_timeout=5000;")
        cursor = await db.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('checkpoints', 'writes')"
        )
        tables = {row[0] for row in await cursor.fetchall()}
        if "checkpoints" not in tables:
            return 0

        rows = await (
            await db.execute(
                "SELECT thread_id, checkpoint_id, type, checkpoint FROM checkpoints WHERE thread_id LIKE 'guest:%'"
            )
        ).fetchall()

        if not rows:
            return 0

        latest_by_thread: dict[str, datetime] = {}
        for thread_id, checkpoint_id, cp_type, cp_blob in rows:
            ts = _extract_checkpoint_timestamp(checkpoint_id, cp_type, cp_blob, serde)
            if ts is None:
                continue
            prev = latest_by_thread.get(thread_id)
            if prev is None or ts > prev:
                latest_by_thread[thread_id] = ts

        stale_threads = [tid for tid, latest_ts in latest_by_thread.items() if latest_ts < cutoff]
        if not stale_threads:
            return 0

        deleted_total = 0
        chunk_size = 400
        for idx in range(0, len(stale_threads), chunk_size):
            batch = stale_threads[idx : idx + chunk_size]
            placeholders = ",".join("?" for _ in batch)
            if "writes" in tables:
                res_w = await db.execute(
                    f"DELETE FROM writes WHERE thread_id IN ({placeholders})",
                    batch,
                )
                deleted_total += max(res_w.rowcount or 0, 0)
            res_c = await db.execute(
                f"DELETE FROM checkpoints WHERE thread_id IN ({placeholders})",
                batch,
            )
            deleted_total += max(res_c.rowcount or 0, 0)

        await db.commit()
        if deleted_total > 0:
            logger.info(
                f"Pruned {deleted_total} stale guest checkpoint/write rows across {len(stale_threads)} guest threads (ttl_days={ttl_days})."
            )
        return deleted_total
