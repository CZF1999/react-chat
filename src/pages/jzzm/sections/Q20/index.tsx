import React, { useCallback, useMemo, useState } from "react";
import { Button, Space, Switch, Typography } from "antd";
import { ThemeCtx, type Item } from "./ThemeContext";
import { Middle } from "./Middle";

const Q20: React.FC = () => {
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [items, setItems] = useState<Item[]>([]);
  const [stableValue, setStableValue] = useState(true);
  const [noise, setNoise] = useState(0);

  const toggle = useCallback(() => {
    setMode((m) => (m === "light" ? "dark" : "light"));
  }, []);

  const addName = useCallback((name: string, age: number) => {
    setItems((prev) => [...prev, { name, age }]);
  }, []);

  const unstable = {
    mode,
    label: mode === "light" ? "浅色" : "深色",
    toggle,
    items,
    addName,
  };
  const stable = useMemo(
    () => ({
      mode,
      label: mode === "light" ? "浅色" : "深色",
      toggle,
      items,
      addName,
    }),
    [mode, toggle, items, addName],
  );
  const value = stableValue ? stable : unstable;

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>Context 避免 props drilling。Provider value
        引用变 → 所有消费者重渲染。高频变化数据更适合 Zustand/Redux 或拆
        context。Context 也可传方法；方法用 <code>useCallback</code>，整包
        value 用 <code>useMemo</code> 稳住引用。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={toggle}>
            切换主题
          </Button>
          <Button onClick={() => addName(`示例${items.length + 1}`, 18 + items.length)}>
            添加示例人名
          </Button>
          <Button onClick={() => setNoise((n) => n + 1)}>
            父无关 state + 1（{noise}）
          </Button>
          <span>value 用 useMemo 稳定</span>
          <Switch checked={stableValue} onChange={setStableValue} />
        </Space>
        {/* 唯一「传参」点：Provider 的 value（含 toggle / addName）；Middle / DeepChild 都不收 props */}
        <ThemeCtx.Provider value={value}>
          <Middle />
        </ThemeCtx.Provider>
        <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
          关掉稳定后，点「无关 state」也会让消费者重渲（每次新 value 对象）。
          深层按钮与顶部共用同一 toggle / addName（Context 方法）。
        </Typography.Paragraph>
      </div>

      <p className="jzzm-section__oral">
        口述：跨层传参好用；能传方法；value 引用一变全家重渲，稳住引用，高频别硬塞。
      </p>
    </div>
  );
};

export default Q20;
