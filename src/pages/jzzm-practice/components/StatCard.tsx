import React, { memo } from "react";
import { RenderBadge, useRenderCount } from "./RenderBadge";

interface Props {
  title: string;
  value: string | number;
  style?: React.CSSProperties;
  onClick?: () => void;
  showRenderCount?: boolean;
}

function StatCardInner({
  title,
  value,
  style,
  onClick,
  showRenderCount,
}: Props) {
  const renders = useRenderCount();

  return (
    <button
      type="button"
      className="jzzm-rev-stat"
      style={style}
      onClick={onClick}
    >
      <div className="jzzm-rev-stat__title">
        {title}
        {showRenderCount ? <RenderBadge count={renders} /> : null}
      </div>
      <div className="jzzm-rev-stat__value">{value}</div>
    </button>
  );
}

/**
 * FILL:Q24 — 用 React.memo 包裹 StatCardInner 再导出。
 * 当前未 memo；请改成：export const StatCard = memo(StatCardInner);
 */
export const StatCard = StatCardInner;
void memo;
