import db from '../db.js';

/**
 * 校验会话属于当前用户。
 * - 无 DB：放行（无持久化降级，无法隔离）
 * - 不存在：404
 * - 非本人：403
 */
export async function assertSessionOwner(
  sessionId: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; status: 403 | 404; error: string }> {
  if (!db.pool) return { ok: true };

  try {
    const [rows] = await db.pool.query(
      'SELECT user_id FROM sessions WHERE id = ? LIMIT 1',
      [sessionId],
    );
    const row = (rows as any[])[0];
    if (!row) {
      return { ok: false, status: 404, error: '会话不存在' };
    }
    if (row.user_id && row.user_id !== userId) {
      return { ok: false, status: 403, error: '无权访问该会话' };
    }
    // 历史无 user_id 的行：首次访问的用户认领
    if (!row.user_id) {
      await db.pool.query('UPDATE sessions SET user_id = ? WHERE id = ? AND user_id IS NULL', [
        userId,
        sessionId,
      ]);
    }
    return { ok: true };
  } catch (err) {
    console.error('[sessionAccess] assertSessionOwner 失败:', err);
    return { ok: false, status: 404, error: '会话校验失败' };
  }
}
