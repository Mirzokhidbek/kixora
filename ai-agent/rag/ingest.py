import os
import re
from pathlib import Path
from typing import Any, Callable, List
import chromadb
from chromadb.api.types import EmbeddingFunction
from chromadb.config import Settings as ChromaSettings

try:
    from config import settings
except ImportError:
    from ..config import settings


class GeminiChromaEmbeddingFunction(EmbeddingFunction):
    """Embeds documents using Google Generative AI embeddings."""

    def __init__(self, api_key: str | None = None, model_name: str | None = None):
        self.api_key = api_key or settings.google_api_key
        self.model_name = model_name or settings.embedding_model

    def name(self) -> str:
        return "gemini_embedding"

    def embed_query(self, input: List[str]) -> List[List[float]]:
        return self(input)

    def embed_documents(self, input: List[str]) -> List[List[float]]:
        return self(input)

    def __call__(self, input: List[str]) -> List[List[float]]:
        if not self.api_key:
            raise ValueError("GOOGLE_API_KEY must be provided for Gemini embeddings")
        from langchain_google_genai import GoogleGenerativeAIEmbeddings

        embedder = GoogleGenerativeAIEmbeddings(
            model=self.model_name,
            google_api_key=self.api_key,
        )
        return embedder.embed_documents(input)


def parse_markdown_policy(file_path: Path) -> list[dict[str, Any]]:
    """
    Parses markdown document into structured sections based on headers.
    Returns list of chunks with content, doc_title, section, and source_file.
    """
    text = file_path.read_text(encoding="utf-8")
    lines = text.splitlines()

    doc_title = file_path.stem.replace("_", " ").title()
    chunks: list[dict[str, Any]] = []
    current_section = "General"
    current_content: list[str] = []

    for line in lines:
        if line.startswith("# "):
            doc_title = line[2:].strip()
        elif line.startswith("## "):
            if current_content:
                section_text = "\n".join(current_content).strip()
                if section_text:
                    chunks.append({
                        "content": section_text,
                        "doc_title": doc_title,
                        "section": current_section,
                        "source_file": file_path.name,
                    })
                current_content = []
            current_section = line[3:].strip()
        else:
            current_content.append(line)

    if current_content:
        section_text = "\n".join(current_content).strip()
        if section_text:
            chunks.append({
                "content": section_text,
                "doc_title": doc_title,
                "section": current_section,
                "source_file": file_path.name,
            })

    return chunks


def ingest_policies(
    policy_dir: Path | str | None = None,
    chroma_dir: Path | str | None = None,
    embedding_function: Any = None,
    collection_name: str = "kixora_policies",
) -> chromadb.Collection:
    """
    Loads all markdown policy files, chunks them by sections,
    and persists them to ChromaDB using cosine distance.
    """
    if policy_dir is None:
        policy_dir = settings.absolute_policies_dir
    else:
        policy_dir = Path(policy_dir)

    if chroma_dir is None:
        chroma_dir = settings.absolute_chroma_dir
    else:
        chroma_dir = Path(chroma_dir)

    chroma_dir.mkdir(parents=True, exist_ok=True)

    if embedding_function is None:
        embedding_function = GeminiChromaEmbeddingFunction()

    client = chromadb.PersistentClient(
        path=str(chroma_dir),
        settings=ChromaSettings(anonymized_telemetry=False),
    )

    try:
        client.delete_collection(name=collection_name)
    except Exception:
        pass

    collection = client.create_collection(
        name=collection_name,
        metadata={"hnsw:space": "cosine"},
        embedding_function=embedding_function,
    )

    md_files = sorted(policy_dir.glob("*.md"))
    all_chunks: list[dict[str, Any]] = []
    for md_file in md_files:
        all_chunks.extend(parse_markdown_policy(md_file))

    if all_chunks:
        ids: list[str] = []
        documents: list[str] = []
        metadatas: list[dict[str, Any]] = []

        for idx, chunk in enumerate(all_chunks):
            chunk_id = f"{chunk['source_file']}#{chunk['section']}_{idx}"
            full_text = f"Document: {chunk['doc_title']}\nSection: {chunk['section']}\n\n{chunk['content']}"

            ids.append(chunk_id)
            documents.append(full_text)
            metadatas.append({
                "source_file": chunk["source_file"],
                "doc_title": chunk["doc_title"],
                "section": chunk["section"],
            })

        collection.upsert(
            ids=ids,
            documents=documents,
            metadatas=metadatas,
        )

    return collection


if __name__ == "__main__":
    print("Starting Kixora policy ingestion into ChromaDB...")
    col = ingest_policies()
    print(f"Policy ingestion complete! Total chunks indexed in ChromaDB: {col.count()}")

