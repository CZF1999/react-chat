import React, { useEffect } from "react";

export function Ticker({ onLog }: { onLog: (msg: string) => void }) {
  useEffect(() => {
    onLog("effect：启动定时器");
    const id = window.setInterval(() => {
      onLog("tick…");
    }, 1000);
    return () => {
      clearInterval(id);
      onLog("cleanup：clearInterval（卸载或依赖变化前）");
    };
  }, [onLog]);

  return <div className="jzzm-pill jzzm-pill--ok">Ticker 已挂载</div>;
}
