/**
 * 前端错误上报适配点：配置 VITE_SENTRY_DSN 时可替换为 Sentry。
 * 当前默认仅在开发环境打日志，避免生产噪音。
 */
/** @interview Q35 | 工程化质量：错误边界 + 基础监控上报点 · react-interview-prep.md */
export function reportClientError(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  if (import.meta.env.DEV) {
    console.error("[reportClientError]", error, context);
  }
  // 预留：if (import.meta.env.VITE_SENTRY_DSN) { Sentry.captureException(...) }
}
