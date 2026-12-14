"""启动入口：确保 HF 镜像环境变量在依赖导入前生效。"""

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

# 国内默认镜像，避免直连 huggingface.co 失败
os.environ.setdefault(
    "HF_ENDPOINT",
    os.getenv("HF_ENDPOINT", "https://hf-mirror.com"),
)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
