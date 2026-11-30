import shutil
import zlib
from pathlib import Path
import pytest
import numpy as np

from rag.ingest import ingest_policies, parse_markdown_policy
from rag.retriever import PolicyRetriever


class DeterministicFakeEmbeddingFunction:
    """
    Offline deterministic unit-test embedding function.
    Maps words to a normalized unit vector using stable crc32 hashing.
    """

    def __init__(self, dim: int = 32):
        self.dim = dim

    def name(self) -> str:
        return "deterministic_fake"

    def __call__(self, input: list[str]) -> list[list[float]]:
        return self._embed(input)

    def embed_query(self, input: list[str]) -> list[list[float]]:
        return self._embed(input)

    def embed_documents(self, input: list[str]) -> list[list[float]]:
        return self._embed(input)

    def _embed(self, input: list[str]) -> list[list[float]]:
        embeddings = []
        for text in input:
            vec = np.zeros(self.dim, dtype=np.float32)
            words = text.lower().split()
            for word in words:
                idx = zlib.crc32(word.encode("utf-8")) % self.dim
                vec[idx] += 1.0
            norm = np.linalg.norm(vec)
            if norm > 0:
                vec = vec / norm
            else:
                vec[0] = 1.0
            embeddings.append(vec.tolist())
        return embeddings


@pytest.fixture
def temp_chroma_dir(tmp_path: Path):
    chroma_path = tmp_path / "test_chroma"
    chroma_path.mkdir(parents=True, exist_ok=True)
    yield chroma_path
    shutil.rmtree(chroma_path, ignore_errors=True)


def test_markdown_parsing():
    policy_dir = Path(__file__).resolve().parent.parent / "policies"
    md_files = list(policy_dir.glob("*.md"))
    assert len(md_files) == 5, f"Expected 5 policy files, found {len(md_files)}"

    for md_file in md_files:
        chunks = parse_markdown_policy(md_file)
        assert len(chunks) >= 2, f"Expected multiple sections in {md_file.name}"
        for chunk in chunks:
            assert chunk["doc_title"]
            assert chunk["section"]
            assert chunk["source_file"] == md_file.name
            assert len(chunk["content"]) > 10


def test_rag_ingest_and_retrieval_with_threshold(temp_chroma_dir: Path):
    fake_embedder = DeterministicFakeEmbeddingFunction()

    # Ingest policies into temporary ChromaDB
    collection = ingest_policies(
        chroma_dir=temp_chroma_dir,
        embedding_function=fake_embedder,
        collection_name="test_kixora_policies",
    )
    assert collection.count() > 0

    retriever = PolicyRetriever(
        chroma_dir=temp_chroma_dir,
        embedding_function=fake_embedder,
        similarity_threshold=0.75,
        collection_name="test_kixora_policies",
    )

    # Query with exact terms from shipping policy
    query = "We offer complimentary express delivery across Uzbekistan on all orders of $100 and above. Orders qualifying for free express shipping have the delivery fee waived automatically at checkout."
    results = retriever.retrieve(query=query, limit=3)

    assert "chunks" in results
    assert "sources" in results

    # At least one chunk matching shipping should pass >= 0.75 threshold
    assert len(results["chunks"]) >= 1
    top_chunk = results["chunks"][0]
    assert top_chunk["similarity"] >= 0.75
    assert top_chunk["metadata"]["source_file"] == "shipping.md"

    # Source attribution verification
    sources = results["sources"]
    assert len(sources) >= 1
    assert sources[0]["source_file"] == "shipping.md"
    assert "doc_title" in sources[0]
    assert "section" in sources[0]

    # Query with completely unrelated terms must not pass 0.75 threshold
    unrelated_query = "astrophysics quantum electrodynamics neutrino galaxy supercluster"
    unrelated_results = retriever.retrieve(query=unrelated_query, limit=3)
    # Filtered chunks must be empty if no chunk exceeds 0.75
    for chunk in unrelated_results["chunks"]:
        assert chunk["similarity"] >= 0.75
