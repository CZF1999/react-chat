import type { Response, NextFunction } from 'express';
import type { AuthedRequest } from './auth.js';

/** 每用户每分钟最大请求数（聊天+会话写操作共用） */
const QPM = Math.max(
  1,
  parseInt(process.env.CHAT_RATE_LIMIT_QPM || '60', 10) || 60,
);

const hits = new Map<string, number[]>();

/**
 * 滑动窗口约 60s 的简易限流；超限 429 + retryAfter（秒）。
 */
export function rateLimitByUser(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  const userId = req.userId;
  if (!userId) {
    next();
    return;
  }

  const now = Date.now();
  const windowMs = 60_000;
  let arr = hits.get(userId) || [];
  arr = arr.filter((t) => now - t < windowMs);
  if (arr.length >= QPM) {
    const oldest = arr[0] || now;
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({
      error: '请求过于频繁，请稍后再试',
      retryAfter,
    });
    return;
  }
  arr.push(now);
  hits.set(userId, arr);
  next();
}
