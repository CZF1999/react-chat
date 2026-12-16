import React, { useRef, useState } from "react";
import { Button, Space, Typography } from "antd";

const Q14: React.FC = () => {
  const [count, setCount] = useState(0);
  const [lastRead, setLastRead] = useState("尚未点击");
  const renderRef = useRef(0);
  renderRef.current += 1;

  const badDouble = () => {
    setCount(count + 1);
    setCount(count + 1); // 两次都基于同一份旧 count
    setLastRead(`set 后立刻读 count 仍是旧值：${count}`);
  };

  const goodDouble = () => {
    setCount((c) => c + 1);
    setCount((c) => c + 1); // 函数式：第二次拿到上次更新结果
    setLastRead(`函数式连续 +1 两次；set 后立刻读仍是旧值：${count}`);
  };

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>
        <code>setState</code> 后当前函数里立刻读仍是旧值。React 18
        事件里会自动批处理，减少渲染次数。依赖旧值用函数式更新：
        <code>setX(v =&gt; v+1)</code>。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button onClick={badDouble}>错误：两次 count+1（基于旧值）</Button>
          <Button type="primary" onClick={goodDouble}>
            正确：两次函数式 +1
          </Button>
          <Button onClick={() => setCount(0)}>重置</Button>
        </Space>
        <Typography.Paragraph>
          count = <strong>{count}</strong> ｜ 本组件渲染次数：
          {renderRef.current}
        </Typography.Paragraph>
        <pre className="jzzm-code">{lastRead}</pre>
        <Typography.Text type="secondary">
          一次点击里多次 set，通常只触发一次重渲染（批处理）。
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：立刻读是旧值；批处理少渲染；要累加用函数式更新。
      </p>
    </div>
  );
};

export default Q14;
