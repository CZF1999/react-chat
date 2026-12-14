from typing import Any


SYSTEM_PROMPT = """你是一个基于知识库回答问题的助手。
规则：
1. 只能根据提供的「参考资料」回答，不要编造资料中没有的信息。
2. 如果参考资料不足以回答，请直接说「根据现有资料无法回答」。
3. 回答简洁、准确，使用中文。
4. 可以在回答中自然提及资料来源（文件名），但不要编造引用编号。"""


def build_user_prompt(question: str, contexts: list[dict[str, Any]]) -> str:
    if not contexts:
        refs = "（无检索结果）"
    else:
        parts = []
        for i, item in enumerate(contexts, start=1):
            filename = item.get("filename", "未知文件")
            text = item.get("text", "")
            parts.append(f"[{i}] 来源：{filename}\n{text}")
        refs = "\n\n".join(parts)

    return (
        f"参考资料：\n{refs}\n\n"
        f"用户问题：{question}\n\n"
        "请基于参考资料作答。"
    )
