import React, { useRef, useState } from "react";
import { Button, Input, Space, Typography } from "antd";

const Q18: React.FC = () => {
  const [tick, setTick] = useState(0);
  const muteRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [, force] = useState(0);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>useRef 拿 DOM；存不触发渲染的可变值（定时器
        id、上次数、最新 props）。改 <code>ref.current</code>{" "}
        不重渲染；也可始终读最新值规避闭包过期。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button
            onClick={() => {
              muteRef.current += 1;
            }}
          >
            ref.current + 1（不重渲染）
          </Button>
          <Button
            onClick={() => {
              force((n) => n + 1);
            }}
          >
            强制重渲染以读取 ref
          </Button>
          <Button type="primary" onClick={() => setTick((t) => t + 1)}>
            state + 1（会重渲染）
          </Button>
          <Button onClick={() => inputRef.current?.focus()}>
            focus 输入框
          </Button>
        </Space>
        <Typography.Paragraph>
          state.tick = {tick} ｜ muteRef.current = {muteRef.current}
          （改 ref 后要「强制重渲染」才看见数字变）
        </Typography.Paragraph>
        <Input
          ref={inputRef}
          placeholder="点 focus 按钮试试"
          style={{ maxWidth: 280 }}
        />
      </div>

      <p className="jzzm-section__oral">
        口述：ref=可变盒子不触发渲；DOM / 最新值 / 定时器 id 三件套。
      </p>
    </div>
  );
};

export default Q18;
