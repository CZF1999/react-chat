import React, { useEffect, useState } from "react";
import { Typography } from "antd";

export function StaleInterval({ count }: { count: number }) {
  const [log, setLog] = useState("等待 tick…");

  useEffect(() => {
    const id = window.setInterval(() => {
      // 故意漏掉 count：闭包一直是初次挂载时的 0
      setLog(`漏依赖：读到的 count = ${count}`);
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 教学：故意漏依赖
  }, []);

  return <Typography.Text type="danger">{log}</Typography.Text>;
}
