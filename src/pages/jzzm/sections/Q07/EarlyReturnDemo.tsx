import React from "react";
import { Tag } from "antd";

export function EarlyReturnDemo({ count }: { count: number }) {
  if (count <= 0) {
    return <Tag>提前 return：count ≤ 0，不渲染徽章</Tag>;
  }
  return <Tag color="green">提前 return：徽章 count={count}</Tag>;
}
