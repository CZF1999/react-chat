import React, { useState } from "react";
import { Button, Space, Typography } from "antd";

const Q09: React.FC = () => {
  const [title, setTitle] = useState("标题 A");
  const [tick, setTick] = useState(0);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>虚拟 DOM 用 JS 对象描述 UI，diff 后尽量少改真实 DOM。
        价值更多是声明式、跨平台、批量更新、可预测——不是「一定比直接操作 DOM
        快」。简单改一两个节点，直接改 DOM 可能更快。
      </p>

      <div className="jzzm-demo">
        <Space style={{ marginBottom: 12 }}>
          <Button
            type="primary"
            onClick={() => {
              setTitle((t) => (t === "标题 A" ? "标题 B" : "标题 A"));
              setTick((n) => n + 1);
            }}
          >
            只改标题文案
          </Button>
          <Typography.Text type="secondary">
            示意：diff 后只标「变更」节点（高亮），旁边节点保持不动
          </Typography.Text>
        </Space>

        <div className="jzzm-demo__row">
          <div
            className={`jzzm-demo__col jzzm-pill ${tick ? "jzzm-pill--hot" : ""}`}
            key={`title-${tick}`}
          >
            <div className="jzzm-demo__label">可能更新的节点</div>
            <strong>{title}</strong>
            <div style={{ fontSize: 12, color: "#666" }}>
              更新次数示意：{tick}
            </div>
          </div>
          <div className="jzzm-demo__col jzzm-pill jzzm-pill--ok">
            <div className="jzzm-demo__label">未变节点（复用）</div>
            <span>侧栏 / 页脚文案不变</span>
          </div>
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：vDOM=描述+diff；卖点是工程性；别背「一定更快」。
      </p>
    </div>
  );
};

export default Q09;
