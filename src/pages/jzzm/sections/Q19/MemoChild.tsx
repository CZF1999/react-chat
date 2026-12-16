import React, { useRef } from "react";
import { Button } from "antd";

/** memo 子组件：props 不变就不重渲；用渲染次数当面反馈 */
export const MemoChild = React.memo(function MemoChild({
  title,
  onPing,
}: {
  title: string;
  onPing: () => void;
}) {
  const renderCount = useRef(0);
  renderCount.current += 1;
  return (
    <div className="jzzm-demo" style={{ marginTop: 0 }}>
      <div>
        {title}
        <br />
        渲染次数：<strong>{renderCount.current}</strong>
      </div>
      <Button size="small" style={{ marginTop: 8 }} onClick={onPing}>
        子按钮 ping
      </Button>
    </div>
  );
});
