from pathlib import Path

from pypdf import PdfReader

from app.config import get_settings
from app.rag.chunking import split_text
from app.services.embeddings import embed_texts
from app.storage import files as file_store
from app.storage.vectorstore import add_chunks, delete_by_doc_id


SUPPORTED_SUFFIXES = {".txt", ".md", ".markdown", ".pdf"}


def extract_text(path: Path) -> str:
    suffix = path.suffix.lower()
    if suffix in {".txt", ".md", ".markdown"}:
        return path.read_text(encoding="utf-8", errors="ignore")

    if suffix == ".pdf":
        reader = PdfReader(str(path))
        pages = []
        for page in reader.pages:
            pages.append(page.extract_text() or "")
        return "\n".join(pages).strip()

    raise ValueError(f"不支持的文件类型: {suffix}")


def ingest_uploaded_file(filename: str, content: bytes) -> dict:
    suffix = Path(filename).suffix.lower()
    if suffix not in SUPPORTED_SUFFIXES:
        raise ValueError("仅支持 PDF / TXT / Markdown 文件")

    if not content:
        raise ValueError("文件内容为空")

    doc = file_store.save_upload(filename, content)
    path = Path(doc["path"])

    try:
        text = extract_text(path)
        if not text.strip():
            raise ValueError("未能从文件中提取到文本内容")

        settings = get_settings()
        chunks = split_text(
            text,
            chunk_size=settings.chunk_size,
            chunk_overlap=settings.chunk_overlap,
        )
        if not chunks:
            raise ValueError("文本切分后没有有效片段")

        documents = [c.text for c in chunks]
        embeddings = embed_texts(documents)
        ids = [f"{doc['id']}_{c.chunk_index}" for c in chunks]
        metadatas = [
            {
                "doc_id": doc["id"],
                "filename": filename,
                "chunk_index": c.chunk_index,
            }
            for c in chunks
        ]

        add_chunks(
            ids=ids,
            documents=documents,
            embeddings=embeddings,
            metadatas=metadatas,
        )
        file_store.update_chunk_count(doc["id"], len(chunks))
        doc["chunk_count"] = len(chunks)
        return doc
    except Exception:
        # 入库失败时回滚已保存的文件与元数据
        delete_by_doc_id(doc["id"])
        file_store.delete_doc_files(doc["id"])
        raise


def remove_document(doc_id: str) -> dict:
    deleted_vectors = delete_by_doc_id(doc_id)
    doc = file_store.delete_doc_files(doc_id)
    if doc is None:
        raise FileNotFoundError(f"文档不存在: {doc_id}")
    doc["deleted_vectors"] = deleted_vectors
    return doc
