from fastapi import APIRouter, File, HTTPException, UploadFile

from app.services import ingest
from app.storage import files as file_store

router = APIRouter(prefix="/api/docs", tags=["docs"])


@router.get("")
def list_documents():
    return {"items": file_store.list_docs()}


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="缺少文件名")

    content = await file.read()
    try:
        doc = ingest.ingest_uploaded_file(file.filename, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"入库失败: {exc}") from exc

    return {"item": doc}


@router.delete("/{doc_id}")
def delete_document(doc_id: str):
    try:
        doc = ingest.remove_document(doc_id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"删除失败: {exc}") from exc
    return {"item": doc}
