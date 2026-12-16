import React from "react";
import { Typography } from "antd";
import { useRenderCount } from "./useRenderCount";

export function DefaultChild({ tip }: { tip: string }) {
  const text = useRenderCount("默认子");
  return (
    <div className="jzzm-demo">
      <div>{text}</div>
      <Typography.Text type="secondary">{tip}</Typography.Text>
    </div>
  );
}
