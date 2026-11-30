import asyncio
from pathlib import Path
from typing import Any
import chromadb
from chromadb.config import Settings as ChromaSettings

try:
    from config import settings
    from rag.cache import TTLCache
    from rag.ingest import GeminiChromaEmbeddingFunction
except ImportError:
    from ..config import settings
    from .cache import TTLCache
    from .ingest import GeminiChromaEmbeddingFunction


class PolicyRetriever:
    """
    Retrieves policy context strictly above similarity_threshold.
    Returns structured chunks and deterministic sources metadata.
    """

    def __init__(
        self,
        chroma_dir: Path | str | None = None,
        embedding_function: Any = None,
        similarity_threshold: float | None = None,
        collection_name: str = "kixora_policies",
    ):
        if chroma_dir is None:
            chroma_dir = settings.absolute_chroma_dir
        self.chroma_dir = Path(chroma_dir)

        self.similarity_threshold = (
            similarity_threshold
            if similarity_threshold is not None
            else settings.rag_similarity_threshold
        )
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
        self._cache: TTLCache[dict[str, Any]] = TTLCache(ttl_seconds=600.0, max_size=128)

    def retrieve(self, query: str, limit: int = 4) -> dict[str, Any]:
        """Queries ChromaDB and filters chunks by cosine similarity >= similarity_threshold."""
        cache_key = f"{query.strip().lower()}:{limit}"
        cached = self._cache.get(cache_key)
        if cached is not None:
            return cached

        count = self.collection.count()
        if count == 0:
            return {"chunks": [], "sources": []}

        results = self.collection.query(
            query_texts=[query],
            n_results=min(limit, count),
            include=["documents", "metadatas", "distances"],
        )

        docs = results.get("documents", [[]])[0]
        metas = results.get("metadatas", [[]])[0]
        distances = results.get("distances", [[]])[0]

        filtered_chunks: list[dict[str, Any]] = []
        sources: list[dict[str, str]] = []
        seen_sources: set[tuple[str, str]] = set()

        for doc, meta, dist in zip(docs, metas, distances):
            similarity = 1.0 - float(dist)
            if similarity >= self.similarity_threshold:
                filtered_chunks.append({
                    "content": doc,
                    "metadata": meta,
                    "similarity": round(similarity, 4),
                })
                source_key = (meta.get("source_file", ""), meta.get("section", ""))
                if source_key not in seen_sources:
                    seen_sources.add(source_key)
                    sources.append({
                        "source_file": meta.get("source_file", ""),
                        "doc_title": meta.get("doc_title", ""),
                        "section": meta.get("section", ""),
                    })

        result = {"chunks": filtered_chunks, "sources": sources}
        self._cache.set(cache_key, result)
        return result

    async def aretrieve(self, query: str, limit: int = 4) -> dict[str, Any]:
        cache_key = f"{query.strip().lower()}:{limit}"
        cached = self._cache.get(cache_key)
        if cached is not None:
            return cached
        return await asyncio.to_thread(self.retrieve, query, limit)
