# RAG 学习案例（迁入说明）

本目录对应从 `jat-rag-web` 迁入的 **独立 RAG Demo**，与现有 `/sbsjjc` AI 流式对话**并列、不合并**。

## 怎么区分代码

| 你要看的能力 | 只看这些路径 |
|---|---|
| RAG 前端（上传 / 问答 / citations） | `src/features/rag/` |
| RAG 薄路由入口 | `src/pages/rag/index.tsx` |
| RAG 后端（切分 / Embedding / Chroma / 生成） | `rag-backend/app/` |
| 现有 AI 流式对话前端 | `src/pages/sbsjjc/`、`src/components/Chat/`、`src/store/useChatStore.ts` |
| 现有 AI 对话后端 | `react-node/` |

代理隔离：

- `/api` → Express `react-node`（:3001）
- `/rag-api` → FastAPI `rag-backend`（:8000，Vite 会 rewrite 成 `/api`）

## 启动

### 1. RAG 后端

```powershell
cd rag-backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# 编辑 .env，填入 LLM_API_KEY
python run.py
```

健康检查：<http://127.0.0.1:8000/api/health>

### 2. 统一前端

```powershell
# 仓库根目录
pnpm install
pnpm dev
```

打开：<http://localhost:5173/rag?token=dev>  
或：<http://localhost:5173/rag/chat?token=dev>

### 3.（可选）现有 AI 对话

```powershell
cd react-node
pnpm install
pnpm dev
```

打开：<http://localhost:5173/sbsjjc?token=dev>

## 演示路径

1. 打开「文档管理」，上传 `samples/rag/rag-intro.txt`
2. 打开「知识库问答」，提问：`什么是 RAG？它有什么优点？`
3. 查看回答下方的引用片段

## 学习对照

详见 [architecture.md](./architecture.md)。建议顺序：

1. `rag-backend/app/rag/chunking.py`
2. `rag-backend/app/services/embeddings.py`
3. `rag-backend/app/storage/vectorstore.py`
4. `rag-backend/app/rag/prompts.py`
5. `rag-backend/app/services/generate.py`
