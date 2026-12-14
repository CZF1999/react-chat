from typing import Any

from openai import OpenAI

from app.config import get_settings
from app.rag.prompts import SYSTEM_PROMPT, build_user_prompt
from app.services.retrieve import retrieve_contexts


def _get_llm_client() -> OpenAI:
    settings = get_settings()
    key = (settings.llm_api_key or "").strip()
    if not key or "your-deepseek-api-key" in key.lower():
        raise RuntimeError(
            "未配置有效的 LLM_API_KEY。请编辑 backend/.env，填入真实的 DeepSeek API Key 后重启后端。"
        )
    return OpenAI(
        api_key=key,
        base_url=settings.llm_base_url,
    )


def answer_question(question: str) -> dict[str, Any]:
    question = (question or "").strip()
    if not question:
        raise ValueError("问题不能为空")

    # 先校验密钥，避免无意义的检索耗时
    client = _get_llm_client()
    settings = get_settings()
    contexts = retrieve_contexts(question)

    completion = client.chat.completions.create(
        model=settings.llm_model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": build_user_prompt(question, contexts)},
        ],
        temperature=0.2,
    )

    answer = completion.choices[0].message.content or ""
    citations = [
        {
            "filename": item.get("filename", ""),
            "doc_id": item.get("doc_id", ""),
            "chunk_index": item.get("chunk_index", 0),
            "snippet": (item.get("text") or "")[:240],
            "distance": item.get("distance"),
        }
        for item in contexts
    ]

    return {
        "answer": answer,
        "citations": citations,
    }
