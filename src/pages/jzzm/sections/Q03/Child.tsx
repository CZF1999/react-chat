import React, { useState } from "react";
import { Button, Space, Typography } from "antd";
import type { ChildProps } from "./types";

export function Child({ name, changeName }: ChildProps) {
  const [count, setCount] = useState(0);
  // ❌ 不要写：name = "被改掉" —— props 只读，应由父组件改
  return (
    <div className="jzzm-demo">
      <div className="jzzm-demo__label">子组件（props + 自己的 state）</div>
      <Typography.Paragraph style={{ marginBottom: 8 }}>
        收到的 props.name：<strong>{name}</strong>（只读）
      </Typography.Paragraph>
      <Space>
        <Button onClick={() => setCount((c) => c + 1)}>count + 1</Button>
        <span>子自己的 state.count = {count}</span>
        <Button onClick={() => changeName("小红")}>小红</Button>
        <span>子修改父组件的 name = {name}</span>
      </Space>
    </div>
  );
}
