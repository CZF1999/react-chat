import React from "react";
import { Typography } from "antd";

export function FnHello({ name }: { name: string }) {
  return <Typography.Text>函数组件：你好，{name}</Typography.Text>;
}
