import { Router, type Response } from 'express';
import db from '../db.js';
import type { AuthedRequest } from '../middleware/auth.js';
import { assertSessionOwner } from '../services/sessionAccess.js';

const router = Router();

function paramId(id: string | string[]): string {
  return Array.isArray(id) ? id[0] : id;
}

async function guardSession(
  req: AuthedRequest,
  res: Response,
  sessionId: string,
): Promise<boolean> {
  const userId = req.userId!;
  const result = await assertSessionOwner(sessionId, userId);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return false;
  }
  return true;
}

/** GET /api/sessions - 当前用户会话列表 */
router.get('/', async (req: AuthedRequest, res: Response) => {
  if (!db.pool) {
    res.json({ sessions: [] });
    return;
  }
  try {
    const [rows] = await db.pool.query(
      `SELECT id, title, created_at, updated_at, is_paused, paused_message,
              resume_event_count, active_leaf_id
       FROM sessions
       WHERE user_id = ?
       ORDER BY updated_at DESC`,
      [req.userId],
    );
    const sessions = (rows as any[]).map((row) => ({
      ...row,
      active_leaf_id:
        row.active_leaf_id == null ? null : String(row.active_leaf_id),
    }));
    res.json({ sessions });
  } catch (err) {
    console.error('[sessions] 获取列表失败:', err);
    res.status(500).json({ error: '获取会话列表失败' });
  }
});

/** POST /api/sessions - 创建新会话（绑定 user_id） */
router.post('/', async (req: AuthedRequest, res: Response) => {
  const { id, title } = req.body as { id?: string; title?: string };

  if (!id || !title) {
    res.status(400).json({ error: 'id 和 title 字段不能为空' });
    return;
  }
  if (!db.pool) {
    res.status(503).json({ error: '数据库不可用' });
    return;
  }

  try {
    const now = Date.now();
    await db.pool.query(
      'INSERT INTO sessions (id, title, created_at, updated_at, user_id, next_message_seq) VALUES (?, ?, ?, ?, ?, 1)',
      [id, title || '新对话', now, now, req.userId],
    );
    res.json({
      id,
      title: title || '新对话',
      created_at: now,
      updated_at: now,
    });
  } catch (err: any) {
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: '会话 ID 已存在' });
      return;
    }
    console.error('[sessions] 创建失败:', err);
    res.status(500).json({ error: '创建会话失败' });
  }
});

router.patch('/:id/pause', async (req: AuthedRequest, res: Response) => {
  const id = paramId(req.params.id);
  if (!(await guardSession(req, res, id))) return;

  const { isPaused, pausedMessage, resumeEventCount } = req.body as {
    isPaused?: boolean;
    pausedMessage?: string | null;
    resumeEventCount?: number | null;
  };

  if (!db.pool) {
    res.json({ success: true });
    return;
  }

  try {
    const fields: string[] = [];
    const values: any[] = [];

    if (isPaused !== undefined) {
      fields.push('is_paused = ?');
      values.push(isPaused ? 1 : 0);
    }
    if (pausedMessage !== undefined) {
      fields.push('paused_message = ?');
      values.push(pausedMessage);
    }
    if (resumeEventCount !== undefined) {
      fields.push('resume_event_count = ?');
      values.push(resumeEventCount);
    }

    if (fields.length > 0) {
      fields.push('updated_at = ?');
      values.push(Date.now());
      values.push(id);
      values.push(req.userId);
      await db.pool.query(
        `UPDATE sessions SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
        values,
      );
    }

    res.json({ success: true });
  } catch (err) {
    console.error('[sessions] 更新暂停状态失败:', err);
    res.status(500).json({ error: '更新暂停状态失败' });
  }
});

router.patch('/:id', async (req: AuthedRequest, res: Response) => {
  const id = paramId(req.params.id);
  if (!(await guardSession(req, res, id))) return;

  const { title, activeLeafId } = req.body as {
    title?: string;
    activeLeafId?: string | number | null;
  };

  if (title === undefined && activeLeafId === undefined) {
    res.status(400).json({ error: '至少提供 title 或 activeLeafId' });
    return;
  }
  if (title !== undefined && !title.trim()) {
    res.status(400).json({ error: 'title 字段不能为空' });
    return;
  }
  if (!db.pool) {
    res.json({
      id,
      ...(title !== undefined ? { title: title.trim() } : {}),
      ...(activeLeafId !== undefined ? { activeLeafId } : {}),
    });
    return;
  }

  try {
    const fields: string[] = [];
    const values: any[] = [];

    if (title !== undefined) {
      fields.push('title = ?');
      values.push(title.trim());
    }
    if (activeLeafId !== undefined) {
      fields.push('active_leaf_id = ?');
      const leaf =
        activeLeafId === null || activeLeafId === ''
          ? null
          : Number(activeLeafId);
      values.push(leaf != null && Number.isFinite(leaf) ? leaf : null);
    }
    fields.push('updated_at = ?');
    values.push(Date.now());
    values.push(id);
    values.push(req.userId);

    const [result] = (await db.pool.query(
      `UPDATE sessions SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`,
      values,
    )) as any;

    if (result.affectedRows === 0) {
      res.status(404).json({ error: '会话不存在' });
      return;
    }
    res.json({
      id,
      ...(title !== undefined ? { title: title.trim() } : {}),
      ...(activeLeafId !== undefined ? { activeLeafId } : {}),
    });
  } catch (err) {
    console.error('[sessions] 更新失败:', err);
    res.status(500).json({ error: '更新失败' });
  }
});

router.delete('/:id', async (req: AuthedRequest, res: Response) => {
  const id = paramId(req.params.id);
  if (!(await guardSession(req, res, id))) return;
  if (!db.pool) {
    res.json({ success: true });
    return;
  }

  try {
    const [result] = (await db.pool.query(
      'DELETE FROM sessions WHERE id = ? AND user_id = ?',
      [id, req.userId],
    )) as any;

    if (result.affectedRows === 0) {
      res.status(404).json({ error: '会话不存在' });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error('[sessions] 删除失败:', err);
    res.status(500).json({ error: '删除会话失败' });
  }
});

router.get('/:id/messages', async (req: AuthedRequest, res: Response) => {
  const id = paramId(req.params.id);
  if (!(await guardSession(req, res, id))) return;
  if (!db.pool) {
    res.json({ messages: [], total: 0 });
    return;
  }

  const pageNum = parseInt(req.query.pageNum as string, 10) || 1;
  const pageSize = parseInt(req.query.pageSize as string, 10) || 10;
  const offset = (pageNum - 1) * pageSize;

  try {
    const [countRows] = await db.pool.query(
      'SELECT COUNT(*) AS total FROM messages WHERE session_id = ?',
      [id],
    );
    const total = (countRows as any[])[0]?.total ?? 0;

    const [rows] = await db.pool.query(
      `SELECT id, session_id, role, content, content_blocks, thinking_stages, created_at,
              parent_id, sibling_group_id, version_index
       FROM messages WHERE session_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?`,
      [id, pageSize, offset],
    );

    const messages = (rows as any[]).map((row) => {
      const parseJSON = (val: any) => {
        if (val === null || val === undefined) return undefined;
        if (typeof val === 'object') return val;
        try {
          return JSON.parse(val);
        } catch {
          return undefined;
        }
      };

      return {
        id: String(row.id),
        role: row.role,
        content: row.content,
        contentBlocks: parseJSON(row.content_blocks),
        thinkingStages: parseJSON(row.thinking_stages),
        createdAt: row.created_at,
        parentId: row.parent_id == null ? null : String(row.parent_id),
        siblingGroupId:
          row.sibling_group_id == null
            ? undefined
            : String(row.sibling_group_id),
        versionIndex: row.version_index ?? 0,
      };
    });

    res.json({ messages, total });
  } catch (err) {
    console.error('[sessions] 获取消息失败:', err);
    res.status(500).json({ error: '获取消息失败' });
  }
});

router.post('/:id/messages', async (req: AuthedRequest, res: Response) => {
  const id = paramId(req.params.id);
  if (!(await guardSession(req, res, id))) return;

  const { messages, activeLeafId } = req.body as {
    messages?: any[];
    activeLeafId?: string | number | null;
  };

  if (!messages || !Array.isArray(messages)) {
    res.status(400).json({ error: 'messages 字段不能为空且必须为数组' });
    return;
  }
  if (!db.pool) {
    res.status(503).json({ error: '数据库不可用' });
    return;
  }

  try {
    const conn = await db.pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('DELETE FROM messages WHERE session_id = ?', [id]);

      const stmt = `
        INSERT INTO messages (
          id, session_id, role, content, content_blocks, thinking_stages, created_at,
          parent_id, sibling_group_id, version_index
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      let maxId = 0;
      for (const msg of messages) {
        const mid = Number(msg.id);
        if (!Number.isFinite(mid) || String(msg.id).startsWith('temp_')) {
          continue;
        }
        maxId = Math.max(maxId, mid);
        const parent =
          msg.parentId == null || msg.parentId === ''
            ? null
            : Number(msg.parentId);
        const sibling =
          msg.siblingGroupId == null || msg.siblingGroupId === ''
            ? mid
            : Number(msg.siblingGroupId);
        await conn.query(stmt, [
          mid,
          id,
          msg.role,
          msg.content || '',
          msg.contentBlocks ? JSON.stringify(msg.contentBlocks) : null,
          msg.thinkingStages ? JSON.stringify(msg.thinkingStages) : null,
          msg.createdAt || Date.now(),
          parent != null && Number.isFinite(parent) ? parent : null,
          sibling != null && Number.isFinite(sibling) ? sibling : mid,
          msg.versionIndex ?? 0,
        ]);
      }

      const leaf =
        activeLeafId === undefined
          ? undefined
          : activeLeafId === null || activeLeafId === ''
            ? null
            : Number(activeLeafId);
      const nextSeq = maxId + 1;

      if (leaf !== undefined) {
        await conn.query(
          'UPDATE sessions SET updated_at = ?, active_leaf_id = ?, next_message_seq = GREATEST(next_message_seq, ?) WHERE id = ? AND user_id = ?',
          [
            Date.now(),
            leaf != null && Number.isFinite(leaf) ? leaf : null,
            nextSeq,
            id,
            req.userId,
          ],
        );
      } else {
        await conn.query(
          'UPDATE sessions SET updated_at = ?, next_message_seq = GREATEST(next_message_seq, ?) WHERE id = ? AND user_id = ?',
          [Date.now(), nextSeq, id, req.userId],
        );
      }

      await conn.commit();
      res.json({ success: true, count: messages.length });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('[sessions] 保存消息失败:', err);
    res.status(500).json({ error: '保存消息失败' });
  }
});

export default router;
