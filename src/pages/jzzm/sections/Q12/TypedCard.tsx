import React, { type MouseEvent } from "react";
import { Button, Typography } from "antd";

/** 组件 props 接口 */
export interface TypedCardProps {
  title: string;
  onPing: (e: MouseEvent<HTMLButtonElement>) => void;
}

export function TypedCard({ title, onPing }: TypedCardProps) {
  return (
    <div className="jzzm-demo">
      <Typography.Text strong>{title}</Typography.Text>
      <div style={{ marginTop: 8 }}>
        <Button size="small" onClick={onPing}>
          带 MouseEvent 类型的点击
        </Button>
      </div>
    </div>
  );
}
