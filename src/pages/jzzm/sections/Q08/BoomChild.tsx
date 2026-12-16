import React from "react";
import { Typography } from "antd";

export function BoomChild({ boom }: { boom: boolean }) {
  if (boom) {
    throw new Error("故意抛错，演示 Error Boundary");
  }
  return <Typography.Text>子组件正常</Typography.Text>;
}
