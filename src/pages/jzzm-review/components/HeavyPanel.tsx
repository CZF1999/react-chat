import React from "react";
import { Typography } from "antd";

/** Q26：供 React.lazy 加载的「重」面板（故意拆文件） */
const HeavyPanel: React.FC = () => {
  return (
    <div className="jzzm-rev-card">
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        懒加载重面板
      </Typography.Title>
      <Typography.Paragraph type="secondary">
        本模块通过 <code>React.lazy</code> + <code>Suspense</code>{" "}
        按需加载，切到本 Tab 才下载 chunk，用于演示砍首包。
      </Typography.Paragraph>
      <pre className="jzzm-rev-jsx">{`const Heavy = lazy(() => import("./HeavyPanel"));
<Suspense fallback={<Spin />}>
  <Heavy />
</Suspense>`}</pre>
    </div>
  );
};

export default HeavyPanel;
