import os
from functools import lru_cache

from app.config import get_settings


def _configure_hf_endpoint() -> None:
    settings = get_settings()
    endpoint = (settings.hf_endpoint or "").rstrip("/")
    if not endpoint:
        return

    os.environ["HF_ENDPOINT"] = endpoint
    try:
        import huggingface_hub.constants as hf_constants

        hf_constants.ENDPOINT = endpoint
        # 兼容不同版本 huggingface_hub 的下载 URL 模板
        if hasattr(hf_constants, "HUGGINGFACE_CO_URL_TEMPLATE"):
            hf_constants.HUGGINGFACE_CO_URL_TEMPLATE = (
                endpoint + "/{repo_id}/resolve/{revision}/{filename}"
            )
    except Exception:
        # 镜像配置失败时仍继续，交给默认逻辑报错
        pass


@lru_cache
def get_embedding_model():
    _configure_hf_endpoint()
    from sentence_transformers import SentenceTransformer

    settings = get_settings()
    # 本地模型：首次运行会下载，适合学习 Demo，无需第二家云 API
    return SentenceTransformer(settings.embedding_model)


def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    model = get_embedding_model()
    vectors = model.encode(texts, normalize_embeddings=True)
    return [vector.tolist() for vector in vectors]


def embed_query(text: str) -> list[float]:
    return embed_texts([text])[0]
