import React, { useCallback, useMemo, useRef, useState } from "react";
import { Button, Space, Switch, Typography } from "antd";

/** 故意拖慢一点，方便感受「算不算」的差别 */
function slowDiscount(price: number) {
  let acc = 0;
  console.log("我被触发了")
  for (let i = 0; i < 3_000_000; i++) acc += i % 3;
  return Math.round(price * 0.8 + (acc % 1));
}

/** memo 子组件：props 不变就不重渲；用渲染次数当面反馈 */
const MemoChild = React.memo(function MemoChild({
  title,
  onPing,
}: {
  title: string;
  onPing: () => void;
}) {
  const renderCount = useRef(0);
  renderCount.current += 1;
  return (
    <div className="jzzm-demo" style={{ marginTop: 0 }}>
      <div>
        {title}
        <br />
        渲染次数：<strong>{renderCount.current}</strong>
      </div>
      <Button size="small" style={{ marginTop: 8 }} onClick={onPing}>
        子按钮 ping
      </Button>
    </div>
  );
});

const Q19: React.FC = () => {
  const [price, setPrice] = useState(100);
  /** 和折扣无关的状态：改它只让父组件重渲 */
  const [cart, setCart] = useState(0);
  const [useMemoOn, setUseMemoOn] = useState(true);

  const memoRunCount = useRef(0);
  const plainRunCount = useRef(0);

  const memoPrice = useMemo(() => {
    memoRunCount.current += 1;
    return slowDiscount(price);
  }, [price]);

  let discount: number;
  let calcRuns: number;
  if (useMemoOn) {
    discount = memoPrice;
    calcRuns = memoRunCount.current;
  } else {
    plainRunCount.current += 1;
    discount = slowDiscount(price);
    calcRuns = plainRunCount.current;
  }

  /** 引用永远稳定：点「购物车」时右边子组件不应跟着渲 */
  const stablePing = useCallback(() => {
    console.log("stable ping");
  }, []);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>贵计算用 useMemo（依赖不变就跳过）；传给{" "}
        <code>memo</code> 子的函数用 useCallback 稳住引用。先确认真的卡，再优化。
      </p>

      <div className="jzzm-demo">
        <Space wrap style={{ marginBottom: 12 }}>
          <Button onClick={() => setPrice((p) => p + 10)}>原价 +10</Button>
          <Button type="primary" onClick={() => setCart((c) => c + 1)}>
            购物车 +1（无关重渲）
          </Button>
          <span>开启 useMemo</span>
          <Switch checked={useMemoOn} onChange={setUseMemoOn} />
        </Space>

        <Typography.Paragraph style={{ marginBottom: 8 }}>
          原价 {price} ｜ 购物车 {cart} ｜ 折扣价 {discount}
          <br />
          折扣计算次数：<strong>{calcRuns}</strong>
          <br />
          <Typography.Text type="secondary">
            开 useMemo 后只点「购物车」：次数不应增加；关 useMemo
            再点：每次父重渲都会重算（可能卡一下）。
          </Typography.Text>
        </Typography.Paragraph>

        <div className="jzzm-demo__label" style={{ marginBottom: 8 }}>
          下面点「购物车 +1」，对比左右渲染次数（两边都是 React.memo）
        </div>
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--warn">内联函数</span>
              每次父渲都是新函数 → memo 失效
            </div>
            <MemoChild
              title="左侧子组件"
              onPing={() => console.log("inline ping")}
            />
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--ok">useCallback</span>
              引用稳定 → memo 挡住无关重渲
            </div>
            <MemoChild title="右侧子组件" onPing={stablePing} />
          </div>
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：先找重渲染/贵计算，再 memo；别每个函数都 useCallback。
      </p>
    </div>
  );
};

export default Q19;
