import React, { useEffect, useState } from "react";
import { Button, Space, Typography } from "antd";

function StaleInterval({ count }: { count: number }) {
  const [log, setLog] = useState("等待 tick…");

  useEffect(() => {
    const id = window.setInterval(() => {
      // 故意漏掉 count：闭包一直是初次挂载时的 0
      setLog(`漏依赖：读到的 count = ${count}`);
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 教学：故意漏依赖
  }, []);

  return <Typography.Text type="danger">{log}</Typography.Text>;
}

function FreshInterval({ count }: { count: number }) {
  const [log, setLog] = useState("等待 tick…");

  useEffect(() => {
    const id = window.setInterval(() => {
      setLog(`正确依赖：读到的 count = ${count}`);
    }, 1000);
    return () => clearInterval(id);
  }, [count]);

  return <Typography.Text type="success">{log}</Typography.Text>;
}

const Q16: React.FC = () => {
  const [count, setCount] = useState(0);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>用到的 props/state/函数应进依赖。漏依赖 →
        闭包旧值（偶发错数据）。依赖里放每次新引用的对象/函数 → 可能无限循环。
      </p>

      <div className="jzzm-demo">
        <Space style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={() => setCount((c) => c + 1)}>
            count + 1（{count}）
          </Button>
        </Space>
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--warn">deps = [] 漏 count</span>
            </div>
            <StaleInterval count={count} />
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--ok">deps = [count]</span>
            </div>
            <FreshInterval count={count} />
          </div>
        </div>
      </div>

      <p className="jzzm-section__oral">
        口述：依赖要诚实；漏了拿旧值；乱塞新引用会狂跑 effect。
      </p>
    </div>
  );
};

export default Q16;
