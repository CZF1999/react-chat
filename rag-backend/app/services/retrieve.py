from typing import Any

from app.config import get_settings
from app.services.embeddings import embed_query
from app.storage.vectorstore import query_similar


def retrieve_contexts(question: str, top_k: int | None = None) -> list[dict[str, Any]]:
    settings = get_settings()
    k = top_k or settings.top_k
    embedding = embed_query(question)
    return query_similar(embedding, top_k=k)
