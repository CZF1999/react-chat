import React from "react";
import { Typography } from "antd";
import { useRenderCount } from "./useRenderCount";

export const MemoChild = React.memo(function MemoChild({
  tip,
  meta,
}: {
  tip: string;
  meta: { tag: string };
}) {
  const text = useRenderCount("memo 子");
  return (
    <div className="jzzm-demo">
      <div>{text}</div>
      <Typography.Text type="secondary">
        {tip} / meta.tag={meta.tag}
      </Typography.Text>
    </div>
  );
});
