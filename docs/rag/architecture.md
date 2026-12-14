# RAG 架构说明（学习向）

## 数据流

1. **入库**：上传文件 → 解析文本 → chunk 切分 → 本地 Embedding → 写入 Chroma  
2. **问答**：问题 Embedding → Top-K 检索 → 拼装 Prompt → DeepSeek 生成 → 返回 citations

## 模块对应

| 步骤 | 代码位置 |
|---|---|
| 切分 | `rag-backend/app/rag/chunking.py` |
| Prompt | `rag-backend/app/rag/prompts.py` |
| Embedding | `rag-backend/app/services/embeddings.py` |
| 入库 | `rag-backend/app/services/ingest.py` |
| 检索 | `rag-backend/app/services/retrieve.py` |
| 生成 | `rag-backend/app/services/generate.py` |
| 向量库 | `rag-backend/app/storage/vectorstore.py` |
| 前端 API | `src/features/rag/api/client.ts`（`/rag-api`） |
| 前端页面 | `src/features/rag/pages/` |

## 默认模型

- Chat：DeepSeek（`LLM_*` 环境变量）
- Embedding：`BAAI/bge-small-zh-v1.5`（本地；`HF_ENDPOINT` 默认镜像）

## 与现有 AI 对话的边界

- 本案例**不**使用 `useChatStore` / SSE / `react-node`
- 现有 `/sbsjjc` **不**走 Chroma / FastAPI
