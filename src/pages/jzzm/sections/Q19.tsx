import React, { useCallback, useMemo, useRef, useState } from "react";
import { Button, Space, Switch, Typography } from "antd";

function heavySum(n: number) {
  let s = 0;
  for (let i = 0; i < 2_000_00; i++) s += (n + i) % 7;
  return s;
}

const MemoChild = React.memo(function MemoChild({
  onPing,
}: {
  onPing: () => void;
}) {
  const renders = useRef(0);
  renders.current += 1;
  return (
    <div className="jzzm-demo">
      <div>memo 子渲染 #{renders.current}</div>
      <Button size="small" onClick={onPing}>
        ping
      </Button>
    </div>
  );
});

const Q19: React.FC = () => {
  const [n, setN] = useState(1);
  const [noise, setNoise] = useState(0);
  const [useMemoOn, setUseMemoOn] = useState(true);
  const [stableCb, setStableCb] = useState(true);

  const raw = heavySum(n);
  const memoized = useMemo(() => heavySum(n), [n]);
  const shown = useMemoOn ? memoized : raw;

  const unstable = () => console.log("unstable", noise);
  const stable = useCallback(() => console.log("stable", noise), [noise]);
  const onPing = stableCb ? stable : unstable;

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>贵计算、保持引用稳定传给 memo 子、依赖稳定时用
        useMemo / useCallback。简单计算加 memo 可能更慢；先定位重渲染，再优化。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button onClick={() => setN((v) => v + 1)}>n + 1（重算）</Button>
          <Button type="primary" onClick={() => setNoise((v) => v + 1)}>
            无关 state + 1（父重渲）
          </Button>
          <span>useMemo</span>
          <Switch checked={useMemoOn} onChange={setUseMemoOn} />
          <span>稳定 useCallback</span>
          <Switch checked={stableCb} onChange={setStableCb} />
        </Space>
        <Typography.Paragraph>
          计算结果 = {shown}（开关 useMemo 后点「无关 state」，感受卡顿差异）
        </Typography.Paragraph>
        <div className="jzzm-demo__label">
          memo 子：回调稳定时，点「无关 state」不应涨渲染次数
        </div>
        <MemoChild onPing={onPing} />
      </div>

      <p className="jzzm-section__oral">
        口述：先找重渲染，再 memo；别每个函数都 useCallback。
      </p>
    </div>
  );
};

export default Q19;
