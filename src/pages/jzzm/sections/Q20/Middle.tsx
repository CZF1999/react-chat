import React from "react";
import { DeepChild } from "./DeepChild";

/**
 * 中间层故意不接收、也不向下传任何 props（避免 props drilling）。
 * 主题 + 名单均由上层 ThemeCtx.Provider 提供，DeepChild 自行 useTheme。
 */
export function Middle(_props: Record<string, never>) {
  return (
    <div>
      <div className="jzzm-demo__label">中间层不传 props</div>
      <DeepChild />
    </div>
  );
}
