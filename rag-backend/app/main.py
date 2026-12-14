import os

# 必须在导入 sentence-transformers / huggingface_hub 之前设置镜像
from app.config import ensure_data_dirs, get_settings

_settings = get_settings()
if _settings.hf_endpoint:
    os.environ.setdefault("HF_ENDPOINT", _settings.hf_endpoint)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import chat, docs

app = FastAPI(title="JAT RAG Demo", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(docs.router)
app.include_router(chat.router)


@app.on_event("startup")
def on_startup() -> None:
    ensure_data_dirs()


@app.get("/api/health")
def health():
    settings = get_settings()
    key = (settings.llm_api_key or "").strip()
    llm_configured = bool(key) and "your-deepseek-api-key" not in key.lower()
    return {
        "status": "ok",
        "llm_configured": llm_configured,
        "llm_model": settings.llm_model,
        "llm_base_url": settings.llm_base_url,
        "embedding_model": settings.embedding_model,
        "chunk_size": settings.chunk_size,
        "chunk_overlap": settings.chunk_overlap,
        "top_k": settings.top_k,
    }
