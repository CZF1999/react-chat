import React, { useRef, useState } from "react";
import { Button, Space, Switch, Typography } from "antd";
import { ExpensiveChild } from "./ExpensiveChild";

const Q24: React.FC = () => {
  const [parent, setParent] = useState(0);
  const [passUnstable, setPassUnstable] = useState(false);
  const stableStyle = useRef({ padding: 8 }).current;
  const stableAction = useRef(() => console.log("ok")).current;

  const style = passUnstable ? { padding: 8 } : stableStyle;
  const onAction = passUnstable ? () => console.log("ok") : stableAction;

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>子该 memo：渲染贵、props 多数不变、父更新频繁。
        每次新对象/新函数 → memo 失效。要配合稳定回调与精简 props。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={() => setParent((p) => p + 1)}>
            父 state + 1（{parent}）
          </Button>
          <span>传不稳定 props</span>
          <Switch checked={passUnstable} onChange={setPassUnstable} />
        </Space>
        <ExpensiveChild label="React.memo 子" style={style} onAction={onAction} />
        <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
          关掉「不稳定」：父狂点，子渲染次数应几乎不动；打开后每次新{" "}
          <code>style=&#123;&#123;&#125;&#125;</code> / 内联函数，memo 挡不住。
        </Typography.Paragraph>
      </div>

      <p className="jzzm-section__oral">
        口述：贵+稳才 memo；新对象/新函数等于没 memo。
      </p>
    </div>
  );
};

export default Q24;
