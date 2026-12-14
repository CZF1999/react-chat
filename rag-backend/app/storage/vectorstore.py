from functools import lru_cache
from typing import Any

import chromadb
from chromadb.api.models.Collection import Collection

from app.config import CHROMA_DIR, ensure_data_dirs

COLLECTION_NAME = "jat_rag_docs"


@lru_cache
def get_client() -> chromadb.PersistentClient:
    ensure_data_dirs()
    return chromadb.PersistentClient(path=str(CHROMA_DIR))


def get_collection() -> Collection:
    client = get_client()
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def add_chunks(
    *,
    ids: list[str],
    documents: list[str],
    embeddings: list[list[float]],
    metadatas: list[dict[str, Any]],
) -> None:
    collection = get_collection()
    collection.add(
        ids=ids,
        documents=documents,
        embeddings=embeddings,
        metadatas=metadatas,
    )


def query_similar(
    query_embedding: list[float],
    top_k: int = 4,
) -> list[dict[str, Any]]:
    collection = get_collection()
    if collection.count() == 0:
        return []

    result = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(top_k, collection.count()),
        include=["documents", "metadatas", "distances"],
    )

    docs = result.get("documents", [[]])[0]
    metas = result.get("metadatas", [[]])[0]
    distances = result.get("distances", [[]])[0]
    ids = result.get("ids", [[]])[0]

    items: list[dict[str, Any]] = []
    for i, doc_text in enumerate(docs):
        meta = metas[i] if i < len(metas) else {}
        items.append(
            {
                "id": ids[i] if i < len(ids) else "",
                "text": doc_text or "",
                "filename": meta.get("filename", ""),
                "doc_id": meta.get("doc_id", ""),
                "chunk_index": meta.get("chunk_index", 0),
                "distance": distances[i] if i < len(distances) else None,
            }
        )
    return items


def delete_by_doc_id(doc_id: str) -> int:
    collection = get_collection()
    existing = collection.get(where={"doc_id": doc_id})
    ids = existing.get("ids", [])
    if not ids:
        return 0
    collection.delete(ids=ids)
    return len(ids)
