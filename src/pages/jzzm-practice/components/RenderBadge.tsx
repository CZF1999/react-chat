import React from "react";

/**
 * FILL:Q10/Q18 — 用 useRef 保存计数，每次渲染 +1，返回 count（改 ref 不触发重渲）。
 * 当前返回 0 占位，页面可挂载；请替换实现。
 */
export function useRenderCount(_label?: string): number {
  // throw new Error("FILL Q10/Q18: useRenderCount");
  return 0;
}

export const RenderBadge: React.FC<{ count: number; label?: string }> = ({
  count,
  label,
}) => (
  <span className="jzzm-rev-badge" title={label}>
    {label ? `${label}·` : ""}渲{count}
  </span>
);
