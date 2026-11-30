import asyncio
import logging
from pathlib import Path
from typing import Any

import chromadb
from chromadb.config import Settings as ChromaSettings
import httpx

try:
    from config import settings
    from rag.cache import TTLCache
    from rag.ingest import GeminiChromaEmbeddingFunction
except ImportError:
    from ..config import settings
    from .cache import TTLCache
    from .ingest import GeminiChromaEmbeddingFunction

logger = logging.getLogger("kixora-ai-catalog-index")


def build_product_document(product: dict[str, Any]) -> str:
    """Builds a semantic document for vector indexing: name | collection | colors | specs | description."""
    colors = product.get("productColors") or []
    colors_str = ", ".join(str(c).strip() for c in colors if str(c).strip())
    parts = [
        str(product.get("productName") or "").strip(),
        str(product.get("productCollection") or "").strip(),
        colors_str,
        str(product.get("productMaterial") or "").strip(),
        str(product.get("productMidsole") or "").strip(),
        str(product.get("productOutsole") or "").strip(),
        str(product.get("productDesc") or "").strip(),
    ]
    return " | ".join(part for part in parts if part)


class CatalogSemanticIndex:
    """
    ChromaDB vector index (`kixora_catalog`) for semantic footwear candidate discovery.
    Prices and inventory are always hydrated live from Express before display.
    """

    def __init__(
        self,
        chroma_dir: Path | str | None = None,
        embedding_function: Any = None,
        similarity_threshold: float = 0.50,
        collection_name: str = "kixora_catalog",
    ):
        if chroma_dir is None:
            chroma_dir = settings.absolute_chroma_dir
        self.chroma_dir = Path(chroma_dir)
        self.chroma_dir.mkdir(parents=True, exist_ok=True)

        self.similarity_threshold = similarity_threshold
        self.collection_name = collection_name
        self.embedding_function = embedding_function or GeminiChromaEmbeddingFunction()

        self.client = chromadb.PersistentClient(
            path=str(self.chroma_dir),
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        self.collection = self.client.get_or_create_collection(
            name=self.collection_name,
            metadata={"hnsw:space": "cosine"},
            embedding_function=self.embedding_function,
        )
        self._cache: TTLCache[list[str]] = TTLCache(ttl_seconds=300.0, max_size=128)

    def count(self) -> int:
        try:
            return int(self.collection.count())
        except Exception:
            return 0

    def clear_cache(self) -> None:
        self._cache.clear()

    def index_products(self, products: list[dict[str, Any]], *, prune_missing: bool = False) -> int:
        """Upserts catalog products and optionally removes stale IDs on full snapshots."""
        ids: list[str] = []
        documents: list[str] = []
        metadatas: list[dict[str, Any]] = []
        seen_ids: set[str] = set()

        for product in products:
            if not isinstance(product, dict) or product.get("productStatus") == "DELETE":
                continue

            pid = str(product.get("_id") or product.get("id") or "").strip()
            if not pid or pid in seen_ids:
                continue

            doc = build_product_document(product)
            if not doc:
                continue

            seen_ids.add(pid)
            colors = product.get("productColors") or []
            colors_str = ", ".join(str(c).strip() for c in colors if str(c).strip())
            try:
                price = float(product.get("productPrice") or 0.0)
            except (TypeError, ValueError):
                price = 0.0

            ids.append(pid)
            documents.append(doc)
            metadatas.append(
                {
                    "collection": str(product.get("productCollection") or ""),
                    "price": price,
                    "colors": colors_str,
                }
            )

        if prune_missing:
            try:
                existing = self.collection.get(include=[]).get("ids") or []
                stale_ids = [eid for eid in existing if eid not in seen_ids]
                if stale_ids:
                    self.collection.delete(ids=stale_ids)
            except Exception as exc:
                logger.warning(f"Failed pruning stale catalog IDs: {exc}")

        if ids:
            self.collection.upsert(ids=ids, documents=documents, metadatas=metadatas)

        self._cache.clear()
        return len(ids)

    def search(self, query: str, limit: int = 8, collection: str | None = None) -> list[str]:
        """Synchronously queries ChromaDB and returns ordered candidate product_ids above threshold."""
        cleaned = (query or "").strip()
        if not cleaned or limit <= 0:
            return []

        norm_col = collection.strip().upper() if collection and collection.strip() else None
        cache_key = f"{cleaned.lower()}:{limit}:{norm_col or ''}"
        cached = self._cache.get(cache_key)
        if cached is not None:
            return cached

        total_count = self.count()
        if total_count == 0:
            return []

        query_kwargs: dict[str, Any] = {
            "query_texts": [cleaned],
            "n_results": min(limit, total_count),
            "include": ["distances"],
        }
        if norm_col:
            query_kwargs["where"] = {"collection": norm_col}

        try:
            results = self.collection.query(**query_kwargs)
        except Exception as exc:
            logger.warning(f"CatalogSemanticIndex query failed: {exc}")
            return []

        id_row = (results.get("ids") or [[]])[0]
        dist_row = (results.get("distances") or [[]])[0]

        matched_ids = [
            str(pid)
            for pid, dist in zip(id_row, dist_row)
            if (1.0 - float(dist)) >= self.similarity_threshold
        ]
        self._cache.set(cache_key, matched_ids)
        return matched_ids

    async def asearch(self, query: str, limit: int = 8, collection: str | None = None) -> list[str]:
        cleaned = (query or "").strip()
        if not cleaned or limit <= 0:
            return []

        norm_col = collection.strip().upper() if collection and collection.strip() else None
        cache_key = f"{cleaned.lower()}:{limit}:{norm_col or ''}"
        cached = self._cache.get(cache_key)
        if cached is not None:
            return cached

        return await asyncio.to_thread(self.search, cleaned, limit, norm_col)

    async def sync_from_express(
        self,
        api_url: str | None = None,
        max_products: int = 200,
        client: httpx.AsyncClient | None = None,
    ) -> int:
        """Fetches active catalog pages from Express and syncs `kixora_catalog`, pruning deleted/paused items."""
        base_url = (api_url or settings.kixora_api_url).rstrip("/")
        collected: list[dict[str, Any]] = []
        page_size = min(50, max_products)
        page = 1

        owns_client = client is None
        http_client = client or httpx.AsyncClient(timeout=15.0)
        try:
            while len(collected) < max_products:
                resp = await http_client.get(
                    f"{base_url}/product/all",
                    params={"page": page, "limit": page_size},
                )
                resp.raise_for_status()
                batch = resp.json()
                if not isinstance(batch, list) or not batch:
                    break
                collected.extend(batch)
                if len(batch) < page_size:
                    break
                page += 1
        finally:
            if owns_client:
                await http_client.aclose()

        is_complete_snapshot = len(collected) < max_products
        collected = collected[:max_products]
        return await asyncio.to_thread(
            self.index_products,
            collected,
            prune_missing=is_complete_snapshot,
        )

    def delete_product(self, product_id: str) -> bool:
        cleaned = str(product_id or "").strip()
        self._cache.clear()
        if not cleaned:
            return False
        try:
            self.collection.delete(ids=[cleaned])
            return True
        except Exception as exc:
            logger.warning(f"CatalogSemanticIndex delete_product skipped/failed for {cleaned}: {exc}")
            return False

    async def adelete_product(self, product_id: str) -> bool:
        return await asyncio.to_thread(self.delete_product, product_id)

    def upsert_product(self, product: dict[str, Any]) -> str:
        if not isinstance(product, dict):
            raise ValueError("product must be a dict")
        pid = str(product.get("_id") or product.get("id") or "").strip()
        if not pid:
            raise ValueError("product must include '_id' or 'id'")

        status = str(product.get("productStatus") or "PROCESS").strip().upper()
        if status != "PROCESS":
            self.delete_product(pid)
            return "deleted"

        self.index_products([product])
        return "upserted"

    async def aupsert_product(self, product: dict[str, Any]) -> str:
        return await asyncio.to_thread(self.upsert_product, product)
