import json
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.config import META_FILE, UPLOADS_DIR, ensure_data_dirs


def _load_meta() -> dict[str, Any]:
    ensure_data_dirs()
    if not META_FILE.exists():
        return {"docs": []}
    return json.loads(META_FILE.read_text(encoding="utf-8"))


def _save_meta(data: dict[str, Any]) -> None:
    ensure_data_dirs()
    META_FILE.write_text(
        json.dumps(data, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def list_docs() -> list[dict[str, Any]]:
    docs = _load_meta()["docs"]
    return sorted(docs, key=lambda d: d.get("created_at", ""), reverse=True)


def get_doc(doc_id: str) -> dict[str, Any] | None:
    for doc in _load_meta()["docs"]:
        if doc["id"] == doc_id:
            return doc
    return None


def save_upload(filename: str, content: bytes) -> dict[str, Any]:
    ensure_data_dirs()
    doc_id = uuid.uuid4().hex
    suffix = Path(filename).suffix.lower()
    stored_name = f"{doc_id}{suffix}"
    path = UPLOADS_DIR / stored_name
    path.write_bytes(content)

    doc = {
        "id": doc_id,
        "filename": filename,
        "stored_name": stored_name,
        "path": str(path),
        "size": len(content),
        "chunk_count": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    meta = _load_meta()
    meta["docs"].append(doc)
    _save_meta(meta)
    return doc


def update_chunk_count(doc_id: str, chunk_count: int) -> None:
    meta = _load_meta()
    for doc in meta["docs"]:
        if doc["id"] == doc_id:
            doc["chunk_count"] = chunk_count
            break
    _save_meta(meta)


def delete_doc_files(doc_id: str) -> dict[str, Any] | None:
    meta = _load_meta()
    target = None
    remaining = []
    for doc in meta["docs"]:
        if doc["id"] == doc_id:
            target = doc
        else:
            remaining.append(doc)

    if target is None:
        return None

    path = Path(target["path"])
    if path.exists():
        path.unlink()

    meta["docs"] = remaining
    _save_meta(meta)
    return target


def clear_all_uploads() -> None:
    """仅用于测试清理，业务代码勿调用。"""
    if UPLOADS_DIR.exists():
        shutil.rmtree(UPLOADS_DIR)
    ensure_data_dirs()
