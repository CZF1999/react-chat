import React, { useState } from "react";
import { Button, Space, Switch, Typography } from "antd";

const Q13: React.FC = () => {
  // ✅ Hooks 全部在顶层：条件只影响 return，不决定「是否调用 Hook」
  const [enabled, setEnabled] = useState(true);
  const [count, setCount] = useState(0);

  // ❌ 错误示意（不要真写）：
  // if (enabled) {
  //   const [x, setX] = useState(0); // 条件里调用会打乱 Hook 顺序
  // }

  if (!enabled) {
    return (
      <div className="jzzm-section">
        <p className="jzzm-section__point">
          <strong>要点：</strong>Hooks 只在函数组件顶层 / 自定义 Hook
          调用；不要放在条件、循环、嵌套函数里（保证调用顺序稳定）。自定义 Hook 以{" "}
          <code>use</code> 开头。
        </p>
        <div className="jzzm-demo">
          <Space>
            <span>演示开关</span>
            <Switch checked={enabled} onChange={setEnabled} />
          </Space>
          <Typography.Paragraph style={{ marginTop: 12, marginBottom: 0 }}>
            提前 return 可以，因为上面的 <code>useState</code> 每次都会执行（对照
            RequireAuth：Hooks 在前，鉴权 return 在后）。
          </Typography.Paragraph>
        </div>
        <p className="jzzm-section__oral">
          口述：顺序稳定是硬规则；条件只挡 UI，不挡 Hook 调用。
        </p>
      </div>
    );
  }

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>Hooks 只在函数组件顶层 / 自定义 Hook
        调用；不要放在条件、循环、嵌套函数里（保证调用顺序稳定）。自定义 Hook 以{" "}
        <code>use</code> 开头。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">正确：Hooks 顶层 + 条件 return</div>
        <Space wrap>
          <span>演示开关</span>
          <Switch checked={enabled} onChange={setEnabled} />
          <Button onClick={() => setCount((c) => c + 1)}>count + 1</Button>
          <span>count = {count}</span>
        </Space>
        <pre className="jzzm-code" style={{ marginTop: 12 }}>
{`// ✅
const [enabled, setEnabled] = useState(true);
const [count, setCount] = useState(0);
if (!enabled) return <Empty />;

// ❌ 条件里 useState → Hook 顺序错乱
if (enabled) {
  const [x, setX] = useState(0);
}`}
        </pre>
      </div>

      <p className="jzzm-section__oral">
        口述：顺序稳定是硬规则；条件只挡 UI，不挡 Hook 调用。
      </p>
    </div>
  );
};

export default Q13;
