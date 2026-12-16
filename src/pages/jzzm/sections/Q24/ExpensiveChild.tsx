import React, { useRef } from "react";
import { Button } from "antd";

export const ExpensiveChild = React.memo(function ExpensiveChild({
  label,
  style,
  onAction,
}: {
  label: string;
  style?: React.CSSProperties;
  onAction: () => void;
}) {
  const renders = useRef(0);
  renders.current += 1;
  // 故意做一点无意义循环，放大「贵渲染」
  let x = 0;
  for (let i = 0; i < 80_000; i++) x += i % 3;

  return (
    <div className="jzzm-demo" style={style}>
      <div>
        {label}（渲染 #{renders.current}，算了 {x}）
      </div>
      <Button size="small" onClick={onAction}>
        子按钮
      </Button>
    </div>
  );
});
