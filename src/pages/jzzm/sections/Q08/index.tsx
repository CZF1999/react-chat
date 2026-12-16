import React, { useState } from "react";
import { Button, Space } from "antd";
import { FnHello } from "./FnHello";
import { MiniErrorBoundary } from "./MiniErrorBoundary";
import { BoomChild } from "./BoomChild";

const Q08: React.FC = () => {
  const [boom, setBoom] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>新代码默认函数组件 + Hooks。类组件仍常见于 Error
        Boundary（Hooks 版边界能力曾不足）。本项目{" "}
        <code>RootErrorBoundary</code> / <code>MarkdownErrorBoundary</code>{" "}
        就是 class。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">函数组件</div>
        <FnHello name="面试官" />
      </div>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">类组件 Error Boundary</div>
        <Space style={{ marginBottom: 8 }}>
          <Button danger onClick={() => setBoom(true)}>
            触发子组件抛错
          </Button>
        </Space>
        <MiniErrorBoundary
          key={resetKey}
          onReset={() => {
            setBoom(false);
            setResetKey((k) => k + 1);
          }}
        >
          <BoomChild boom={boom} />
        </MiniErrorBoundary>
      </div>

      <p className="jzzm-section__oral">
        口述：默认函数组件；别说「类组件不会」——Error Boundary 仍是类的主场。
      </p>
    </div>
  );
};

export default Q08;
