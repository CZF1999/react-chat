import React from "react";
import { Button, Space, Typography } from "antd";
import type { StructChildProps } from "./types";

export function StructChild({
  items,
  profile,
  addItem,
  removeItem,
  setNick,
  addTag,
  setNumberArr,
}: StructChildProps) {
  // ❌ 不要写：items.push(...) / profile.nick = ... / profile.tags.push(...)
  // props 只读；数组/对象要由父组件做不可变更新
  return (
    <div className="jzzm-demo">
      <div className="jzzm-demo__label">
        子组件改数组 / 对象（回调 + 不可变更新）
      </div>
      <Typography.Paragraph style={{ marginBottom: 8 }}>
        items：<code>{JSON.stringify(items)}</code>
      </Typography.Paragraph>
      <Typography.Paragraph style={{ marginBottom: 8 }}>
        profile：<code>{JSON.stringify(profile)}</code>
      </Typography.Paragraph>
      <Space wrap>
        <Button onClick={() => addItem("桃")}>追加水果</Button>
        <Button onClick={() => removeItem(0)} disabled={items.length === 0}>
          删第一项
        </Button>
        <Button onClick={() => setNick("小红")}>nick = 小红</Button>
        <Button onClick={() => addTag("Hooks")}>tags 加 Hooks</Button>
        <Button onClick={() => setNumberArr(1, 5)}>number 2 改 5</Button>
      </Space>
    </div>
  );
}
