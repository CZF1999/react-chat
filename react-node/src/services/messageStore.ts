/**
 * 会话消息仓储：按 parent_id 回溯拼多轮 history，以及 upsert 落库。
 * 无 MySQL 时读返回空、写 no-op（与可选持久化降级一致）。
 */

import db from '../db.js';
import type { ChatHistoryMessage } from './deepseekService.js';

export const CHAT_HISTORY_LIMIT = 20;

export type MessageRole = 'user' | 'assistant';

export interface StoredMessageRow {
  id: string;
  sessionId: string;
  role: MessageRole;
  content: string;
  contentBlocks?: unknown;
  thinkingStages?: unknown;
  createdAt: number;
  parentId?: string | null;
  siblingGroupId?: string;
  versionIndex?: number;
}

export interface DbMessageNode {
  id: string;
  role: MessageRole;
  content: string;
  parentId: string | null;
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

/** 从 DB 按叶子回溯拼 history */
export async function buildHistoryFromLeaf(
  sessionId: string,
  previousMessageId: string | null | undefined,
  limit = CHAT_HISTORY_LIMIT,
): Promise<ChatHistoryMessage[]> {
  if (!previousMessageId || !db.pool) return [];

  try {
    // 拉该会话全部分叉节点（规模与前端 BRANCH_LOAD 同量级）；无 leaf 则空
    const [rows] = await db.pool.query(
      `SELECT id, role, content, parent_id
       FROM messages WHERE session_id = ?`,
      [sessionId],
    );

    const byId = new Map<string, DbMessageNode>();
    for (const row of rows as any[]) {
      byId.set(row.id, {
        id: row.id,
        role: row.role,
        content: row.content || '',
        parentId: row.parent_id ?? null,
      });
    }

    return historyFromNodes(byId, previousMessageId, limit);
  } catch (err) {
    console.error('[messageStore] buildHistoryFromLeaf 失败:', err);
    return [];
  }
}

/** 读取单条消息（continue 时恢复半成品 blocks） */
export async function getMessageById(
  sessionId: string,
  messageId: string,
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
      id: row.id,
      sessionId: row.session_id,
      role: row.role,
      content: row.content || '',
      contentBlocks: parseJson(row.content_blocks),
      thinkingStages: parseJson(row.thinking_stages),
      createdAt: row.created_at,
      parentId: row.parent_id ?? null,
      siblingGroupId: row.sibling_group_id ?? undefined,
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
  activeLeafId: string | null,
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
