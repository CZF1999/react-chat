import React from "react";

/** 用 ref 计数渲染次数，不触发额外重渲（Q10 / Q18） */
export function useRenderCount(_label?: string) {
  const countRef = React.useRef(0);
  countRef.current += 1;
  return countRef.current;
}

export const RenderBadge: React.FC<{ count: number; label?: string }> = ({
  count,
  label,
}) => (
  <span className="jzzm-rev-badge" title={label}>
    {label ? `${label}·` : ""}渲{count}
  </span>
);
