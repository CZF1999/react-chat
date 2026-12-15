import React, { memo } from "react";
import { RenderBadge, useRenderCount } from "./RenderBadge";

interface Props {
  title: string;
  value: string | number;
  /** 故意可能每次新建的 style，用来演示 memo 失效（Q24） */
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

/** Q24：props 稳定时跳过重渲 */
export const StatCard = memo(StatCardInner);
