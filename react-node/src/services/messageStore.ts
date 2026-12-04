/**
 * 会话消息仓储：按 parent_id 回溯拼多轮 history，以及 upsert 落库。
 * 消息 id 为会话内递增 INT；对外 API 常用字符串形式。
 */

import db from '../db.js';
import type { ChatHistoryMessage } from './deepseekService.js';

export const CHAT_HISTORY_LIMIT = 20;

export type MessageRole = 'user' | 'assistant';

export type MessageId = number;

export interface StoredMessageRow {
  id: MessageId;
  sessionId: string;
  role: MessageRole;
  content: string;
  contentBlocks?: unknown;
  thinkingStages?: unknown;
  createdAt: number;
  parentId?: MessageId | null;
  siblingGroupId?: MessageId;
  versionIndex?: number;
}

export interface DbMessageNode {
  id: string;
  role: MessageRole;
  content: string;
  parentId: string | null;
}

/** 将请求/前端传来的 id 规范为 number；非法则 null */
export function toMessageId(
  value: string | number | null | undefined,
): MessageId | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  const s = String(value);
  if (s.startsWith('temp_')) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

export function messageIdToString(id: MessageId): string {
  return String(id);
}

/** 纯函数：从节点表沿 parent 回溯到根，再转为 DeepSeek history（不含空内容） */
export function historyFromNodes(
  byId: Map<string, DbMessageNode>,
  leafId: string | null | undefined,
  limit = CHAT_HISTORY_LIMIT,
): ChatHistoryMessage[] {
  if (!leafId) return [];

  const path: DbMessageNode[] = [];
  const seen = new Set<string>();
  let cur: string | null | undefined = leafId;

  while (cur) {
    if (seen.has(cur)) break;
    seen.add(cur);
    const node = byId.get(cur);
    if (!node) break;
    path.push(node);
    cur = node.parentId;
  }

  path.reverse();

  return path
    .filter(
      (m) =>
        (m.role === 'user' || m.role === 'assistant') &&
        Boolean(m.content?.trim()),
    )
    .map((m) => ({
      role: m.role,
      content: m.content.trim(),
    }))
    .slice(-limit);
}

function parseJson(val: unknown): unknown {
  if (val === null || val === undefined) return undefined;
  if (typeof val === 'object') return val;
  if (typeof val !== 'string') return undefined;
  try {
    return JSON.parse(val);
  } catch {
    return undefined;
  }
}

/** 事务内分配一对 user/assistant 序号，并推进 next_message_seq */
export async function allocateMessagePair(
  sessionId: string,
): Promise<{ userMessageId: MessageId; messageId: MessageId }> {
  if (!db.pool) {
    throw new Error('数据库不可用，无法分配 message id');
  }
  const conn = await db.pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      'SELECT next_message_seq FROM sessions WHERE id = ? FOR UPDATE',
      [sessionId],
    );
    const seq = (rows as any[])[0]?.next_message_seq;
    if (seq == null) {
      throw new Error('会话不存在，无法分配 message id');
    }
    const userMessageId = Number(seq);
    const messageId = userMessageId + 1;
    await conn.query(
      'UPDATE sessions SET next_message_seq = ? WHERE id = ?',
      [messageId + 1, sessionId],
    );
    await conn.commit();
    return { userMessageId, messageId };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** 同 sibling_group 下下一 version_index */
export async function nextUserVersionIndex(
  sessionId: string,
  siblingGroupId: MessageId,
): Promise<number> {
  if (!db.pool) return 0;
  try {
    const [rows] = await db.pool.query(
      `SELECT COALESCE(MAX(version_index), -1) AS maxIdx
       FROM messages
       WHERE session_id = ? AND sibling_group_id = ? AND role = 'user'`,
      [sessionId, siblingGroupId],
    );
    return Number((rows as any[])[0]?.maxIdx ?? -1) + 1;
  } catch (err) {
    console.error('[messageStore] nextUserVersionIndex 失败:', err);
    return 0;
  }
}

/** 从 DB 按叶子回溯拼 history */
export async function buildHistoryFromLeaf(
  sessionId: string,
  previousMessageId: MessageId | null | undefined,
  limit = CHAT_HISTORY_LIMIT,
): Promise<ChatHistoryMessage[]> {
  if (previousMessageId == null || !db.pool) return [];

  try {
    const [rows] = await db.pool.query(
      `SELECT id, role, content, parent_id
       FROM messages WHERE session_id = ?`,
      [sessionId],
    );

    const byId = new Map<string, DbMessageNode>();
    for (const row of rows as any[]) {
      const id = messageIdToString(Number(row.id));
      byId.set(id, {
        id,
        role: row.role,
        content: row.content || '',
        parentId:
          row.parent_id == null ? null : messageIdToString(Number(row.parent_id)),
      });
    }

    return historyFromNodes(
      byId,
      messageIdToString(previousMessageId),
      limit,
    );
  } catch (err) {
    console.error('[messageStore] buildHistoryFromLeaf 失败:', err);
    return [];
  }
}

/** 读取单条消息（continue 时恢复半成品 blocks） */
export async function getMessageById(
  sessionId: string,
  messageId: MessageId,
): Promise<StoredMessageRow | null> {
  if (!db.pool) return null;
  try {
    const [rows] = await db.pool.query(
      `SELECT id, session_id, role, content, content_blocks, thinking_stages,
              created_at, parent_id, sibling_group_id, version_index
       FROM messages WHERE session_id = ? AND id = ? LIMIT 1`,
      [sessionId, messageId],
    );
    const row = (rows as any[])[0];
    if (!row) return null;
    return {
      id: Number(row.id),
      sessionId: row.session_id,
      role: row.role,
      content: row.content || '',
      contentBlocks: parseJson(row.content_blocks),
      thinkingStages: parseJson(row.thinking_stages),
      createdAt: row.created_at,
      parentId: row.parent_id == null ? null : Number(row.parent_id),
      siblingGroupId:
        row.sibling_group_id == null
          ? undefined
          : Number(row.sibling_group_id),
      versionIndex: row.version_index ?? 0,
    };
  } catch (err) {
    console.error('[messageStore] getMessageById 失败:', err);
    return null;
  }
}

export async function upsertMessage(row: StoredMessageRow): Promise<void> {
  if (!db.pool) return;
  try {
    await db.pool.query(
      `INSERT INTO messages (
         id, session_id, role, content, content_blocks, thinking_stages, created_at,
         parent_id, sibling_group_id, version_index
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         content = VALUES(content),
         content_blocks = VALUES(content_blocks),
         thinking_stages = VALUES(thinking_stages),
         parent_id = VALUES(parent_id),
         sibling_group_id = VALUES(sibling_group_id),
         version_index = VALUES(version_index)`,
      [
        row.id,
        row.sessionId,
        row.role,
        row.content || '',
        row.contentBlocks != null ? JSON.stringify(row.contentBlocks) : null,
        row.thinkingStages != null ? JSON.stringify(row.thinkingStages) : null,
        row.createdAt || Date.now(),
        row.parentId ?? null,
        row.siblingGroupId ?? row.id,
        row.versionIndex ?? 0,
      ],
    );
  } catch (err) {
    console.error('[messageStore] upsertMessage 失败:', err);
  }
}

export async function updateSessionLeaf(
  sessionId: string,
  activeLeafId: MessageId | null,
): Promise<void> {
  if (!db.pool) return;
  try {
    await db.pool.query(
      'UPDATE sessions SET updated_at = ?, active_leaf_id = ? WHERE id = ?',
      [Date.now(), activeLeafId, sessionId],
    );
  } catch (err) {
    console.error('[messageStore] updateSessionLeaf 失败:', err);
  }
}
