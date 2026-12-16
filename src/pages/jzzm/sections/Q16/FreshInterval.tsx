import React, { useEffect, useState } from "react";
import { Typography } from "antd";

export function FreshInterval({ count }: { count: number }) {
  const [log, setLog] = useState("等待 tick…");

  useEffect(() => {
    const id = window.setInterval(() => {
      setLog(`正确依赖：读到的 count = ${count}`);
    }, 1000);
    return () => clearInterval(id);
  }, [count]);

  return <Typography.Text type="success">{log}</Typography.Text>;
}
