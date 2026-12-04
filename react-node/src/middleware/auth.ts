import type { Request, Response, NextFunction } from 'express';

export type AuthedRequest = Request & { userId?: string };

/**
 * 从 Authorization 提取 token 作为 userId（可替换为 JWT/SSO 校验）。
 * 支持：`Authorization: <token>` 或 `Bearer <token>`。
 */
export function resolveToken(req: Request): string | null {
  const raw = req.header('authorization') || req.header('Authorization');
  if (!raw?.trim()) return null;
  const v = raw.trim();
  if (v.toLowerCase().startsWith('bearer ')) {
    const t = v.slice(7).trim();
    return t || null;
  }
  return v;
}

/** 鉴权：无 token → 401；通过后挂 req.userId */
export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  const token = resolveToken(req);
  if (!token) {
    res.status(401).json({ error: '未登录或缺少 Authorization' });
    return;
  }
  // 适配器：当前把 token 当作稳定 userId；正式环境可换成验签后的 sub
  req.userId = token;
  next();
}
