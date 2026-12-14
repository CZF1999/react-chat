from dataclasses import dataclass


@dataclass
class TextChunk:
    text: str
    chunk_index: int


def split_text(text: str, chunk_size: int = 500, chunk_overlap: int = 50) -> list[TextChunk]:
    """按字符切分文本，带重叠，便于学习理解 chunk 边界。"""
    cleaned = text.replace("\r\n", "\n").strip()
    if not cleaned:
        return []

    if chunk_overlap >= chunk_size:
        raise ValueError("chunk_overlap 必须小于 chunk_size")

    chunks: list[TextChunk] = []
    start = 0
    index = 0
    length = len(cleaned)

    while start < length:
        end = min(start + chunk_size, length)
        piece = cleaned[start:end].strip()
        if piece:
            chunks.append(TextChunk(text=piece, chunk_index=index))
            index += 1
        if end >= length:
            break
        start = end - chunk_overlap

    return chunks
