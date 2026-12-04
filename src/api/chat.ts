import type { ChatMessage, ChatSession } from "@/types/chat";
import { API_BASE, chatFetch } from "./chatFetch";

export { API_BASE };

interface SessionRow {
  id: string;
  title: string;
  created_at: number;
  updated_at: number;
  is_paused?: number;
  paused_message?: string | null;
  resume_event_count?: number | null;
  active_leaf_id?: string | null;
}

interface MessageRow {
  id: string;
  role: "user" | "assistant";
  content: string;
  contentBlocks?: ChatMessage["contentBlocks"];
  thinkingStages?: ChatMessage["thinkingStages"];
  createdAt: number;
  parentId?: string | null;
  siblingGroupId?: string;
  versionIndex?: number;
}

async function readError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => ({}));
  return typeof data?.error === "string" ? data.error : fallback;
}

/** 获取当前用户会话列表（不含消息） */
export async function fetchSessions(): Promise<ChatSession[]> {
  const res = await chatFetch("/sessions");
  if (!res.ok) throw new Error(await readError(res, "获取会话列表失败"));
  const data = await res.json();
  return (data.sessions as SessionRow[]).map(
    (row): ChatSession => ({
      id: row.id,
      title: row.title,
      messages: [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      isStreaming: false,
      draftInput: "",
      isPaused: row.is_paused === 1,
      pausedMessage: row.paused_message || undefined,
      resumeEventCount: row.resume_event_count ?? undefined,
      activeLeafId: row.active_leaf_id ?? null,
    }),
  );
}

/** 创建新会话 */
export async function createSessionAPI(
  id: string,
  title: string,
): Promise<void> {
  const res = await chatFetch("/sessions", {
    method: "POST",
    body: JSON.stringify({ id, title }),
  });
  if (!res.ok) {
    throw new Error(await readError(res, "创建会话失败"));
  }
}

/** 删除会话 */
export async function deleteSessionAPI(id: string): Promise<void> {
  const res = await chatFetch(`/sessions/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await readError(res, "删除会话失败"));
}

/** 重命名会话 */
export async function renameSessionAPI(
  id: string,
  title: string,
): Promise<void> {
  const res = await chatFetch(`/sessions/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
  if (!res.ok) throw new Error(await readError(res, "重命名失败"));
}

/** 更新会话当前展示叶子（分叉路径） */
export async function updateActiveLeafAPI(
  id: string,
  activeLeafId: string | null,
): Promise<void> {
  const res = await chatFetch(`/sessions/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ activeLeafId }),
  });
  if (!res.ok) throw new Error(await readError(res, "更新 activeLeafId 失败"));
}

/** 获取某会话的历史消息（分页；分叉场景建议一次拉大页） */
export async function fetchMessages(
  sessionId: string,
  pageNum = 1,
  pageSize = 10,
): Promise<{ messages: ChatMessage[]; total: number; hasMoreOlder: boolean }> {
  const params = new URLSearchParams({
    pageNum: String(pageNum),
    pageSize: String(pageSize),
  });
  const res = await chatFetch(
    `/sessions/${sessionId}/messages?${params}`,
  );
  if (!res.ok) throw new Error(await readError(res, "获取历史消息失败"));
  const data = await res.json();
  const messages = (data.messages as MessageRow[]).map(
    (row): ChatMessage => ({
      id: row.id,
      role: row.role,
      content: row.content,
      contentBlocks: row.contentBlocks,
      thinkingStages: row.thinkingStages,
      createdAt: row.createdAt,
      isStreaming: false,
      parentId: row.parentId ?? null,
      siblingGroupId: row.siblingGroupId,
      versionIndex: row.versionIndex ?? 0,
    }),
  );
  const total: number = data.total ?? messages.length;
  return {
    messages,
    total,
    hasMoreOlder: pageNum * pageSize < total,
  };
}

/** 更新会话暂停状态 */
export async function updatePauseStateAPI(
  sessionId: string,
  state: {
    isPaused: boolean;
    pausedMessage?: string | null;
    resumeEventCount?: number | null;
  },
): Promise<void> {
  const res = await chatFetch(`/sessions/${sessionId}/pause`, {
    method: "PATCH",
    body: JSON.stringify(state),
  });
  if (!res.ok) throw new Error(await readError(res, "更新暂停状态失败"));
}

/** 请求后端优雅停止本会话当前活跃流 */
export async function stopStreamAPI(
  sessionId: string,
): Promise<{
  success: boolean;
  found: boolean;
  eventCount?: number;
  messageId?: number;
}> {
  const res = await chatFetch("/chat/stop_stream", {
    method: "POST",
    body: JSON.stringify({ sessionId }),
  });
  if (!res.ok) throw new Error(await readError(res, "stop_stream 失败"));
  return res.json();
}

/**
 * 批量保存消息（覆盖该会话的所有消息，含全部分支）。
 * 聊天热路径已改由后端 /api/chat upsert，请勿在流式链路调用。
 */
export async function saveMessagesAPI(
  sessionId: string,
  messages: ChatMessage[],
  activeLeafId?: string | null,
): Promise<void> {
  const res = await chatFetch(`/sessions/${sessionId}/messages`, {
    method: "POST",
    body: JSON.stringify({
      messages,
      ...(activeLeafId !== undefined ? { activeLeafId } : {}),
    }),
  });
  if (!res.ok) throw new Error(await readError(res, "保存消息失败"));
}
