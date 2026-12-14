import React, { createContext, useContext, useMemo, useRef, useState } from "react";
import { Button, Space, Switch, Typography } from "antd";

type Theme = { mode: "light" | "dark"; label: string };

const ThemeCtx = createContext<Theme>({ mode: "light", label: "浅色" });

function DeepChild() {
  const theme = useContext(ThemeCtx);
  const renders = useRef(0);
  renders.current += 1;
  return (
    <div
      className="jzzm-demo"
      style={{
        background: theme.mode === "dark" ? "#1f1f1f" : "#fff",
        color: theme.mode === "dark" ? "#f5f5f5" : "#111",
      }}
    >
      <div>
        跨层读到：{theme.label}（mode={theme.mode}）
      </div>
      <Typography.Text type="secondary">
        消费者渲染 #{renders.current}
      </Typography.Text>
    </div>
  );
}

function Middle() {
  return (
    <div>
      <div className="jzzm-demo__label">中间层不传 props</div>
      <DeepChild />
    </div>
  );
}

const Q20: React.FC = () => {
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [stableValue, setStableValue] = useState(true);
  const [noise, setNoise] = useState(0);

  const unstable = { mode, label: mode === "light" ? "浅色" : "深色" };
  const stable = useMemo(
    () => ({ mode, label: mode === "light" ? "浅色" : "深色" }),
    [mode],
  );
  const value = stableValue ? stable : unstable;

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>Context 避免 props drilling。Provider value
        引用变 → 所有消费者重渲染。高频变化数据更适合 Zustand/Redux 或拆
        context。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button
            type="primary"
            onClick={() =>
              setMode((m) => (m === "light" ? "dark" : "light"))
            }
          >
            切换主题
          </Button>
          <Button onClick={() => setNoise((n) => n + 1)}>
            父无关 state + 1（{noise}）
          </Button>
          <span>value 用 useMemo 稳定</span>
          <Switch checked={stableValue} onChange={setStableValue} />
        </Space>
        <ThemeCtx.Provider value={value}>
          <Middle />
        </ThemeCtx.Provider>
        <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
          关掉稳定后，点「无关 state」也会让消费者重渲（每次新 value 对象）。
        </Typography.Paragraph>
      </div>

      <p className="jzzm-section__oral">
        口述：跨层传参好用；value 引用一变全家重渲，高频别硬塞。
      </p>
    </div>
  );
};

export default Q20;
