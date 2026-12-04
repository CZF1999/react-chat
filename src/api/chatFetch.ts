/** 本地默认 `/api`（Vite 代理）；生产用 `VITE_API_BASE` */
export const API_BASE = (
  import.meta.env.VITE_API_BASE?.trim().replace(/\/$/, "") || "/api"
);

export class ChatApiError extends Error {
  status: number;
  retryAfter?: number;
  body?: unknown;

  constructor(
    message: string,
    status: number,
    opts?: { retryAfter?: number; body?: unknown },
  ) {
    super(message);
    this.name = "ChatApiError";
    this.status = status;
    this.retryAfter = opts?.retryAfter;
    this.body = opts?.body;
  }
}

export type ChatAuthHandlers = {
  onUnauthorized?: () => void;
  onForbidden?: (message: string) => void;
  onRateLimited?: (retryAfter: number, message: string) => void;
};

let handlers: ChatAuthHandlers = {};

/** 注册全局鉴权/限流副作用（由对话页挂载时注入） */
export function setChatAuthHandlers(next: ChatAuthHandlers) {
  handlers = { ...handlers, ...next };
}

export function getChatToken(): string | null {
  return localStorage.getItem("token");
}

function clearAuthAndRedirect() {
  localStorage.removeItem("token");
  handlers.onUnauthorized?.();
  const path = window.location.pathname + window.location.search;
  if (!path.startsWith("/login") && typeof window !== "undefined") {
    // jsdom / 单测环境可能无完整 navigation
    try {
      window.location.assign(`/login?redirect=${encodeURIComponent(path)}`);
    } catch {
      /* ignore */
    }
  }
}

/**
 * 聊天 API 专用 fetch：自动带 Authorization，统一 401/403/429。
 */
export async function chatFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = getChatToken();
  const headers = new Headers(init.headers || {});
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", token);
  }

  const url = path.startsWith("http")
    ? path
    : `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;

  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    clearAuthAndRedirect();
    throw new ChatApiError("未登录或登录已过期", 401);
  }

  if (res.status === 403) {
    const data = await res
      .clone()
      .json()
      .catch(() => ({ error: "无权访问" }));
    const msg =
      typeof data?.error === "string" ? data.error : "无权访问该会话";
    handlers.onForbidden?.(msg);
    throw new ChatApiError(msg, 403, { body: data });
  }

  if (res.status === 429) {
    const data = await res
      .clone()
      .json()
      .catch(() => ({}));
    const headerRetry = parseInt(res.headers.get("Retry-After") || "", 10);
    const retryAfter =
      (typeof data?.retryAfter === "number" ? data.retryAfter : undefined) ||
      (Number.isFinite(headerRetry) ? headerRetry : 60);
    const msg =
      typeof data?.error === "string"
        ? data.error
        : "请求过于频繁，请稍后再试";
    handlers.onRateLimited?.(retryAfter, msg);
    throw new ChatApiError(msg, 429, { retryAfter, body: data });
  }

  return res;
}
