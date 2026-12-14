import React, { useEffect, useLayoutEffect, useState } from "react";
import { Button, Space } from "antd";

const Q15: React.FC = () => {
  const [count, setCount] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  const push = (msg: string) => {
    const t = performance.now().toFixed(1);
    setLogs((prev) => [`[${t}ms] ${msg}`, ...prev].slice(0, 12));
  };

  useLayoutEffect(() => {
    push("useLayoutEffect（绘前同步）");
    return () => push("layoutEffect cleanup");
  }, [count]);

  useEffect(() => {
    push("useEffect（绘后异步）");
    return () => push("effect cleanup");
  }, [count]);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>
        <code>useEffect</code>：绘后异步（请求、订阅、日志）。
        <code>useLayoutEffect</code>：DOM 更新后、浏览器绘前同步（量 DOM、防闪烁）。
        默认用 effect，真有布局抖动再上 layout。
      </p>

      <div className="jzzm-demo">
        <Space style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={() => setCount((c) => c + 1)}>
            count + 1（当前 {count}）
          </Button>
          <Button onClick={() => setLogs([])}>清空日志</Button>
        </Space>
        <div className="jzzm-demo__label">
          观察：同一次更新里 layoutEffect 先于 effect；依赖变/卸载前先 cleanup
        </div>
        <pre className="jzzm-code">
          {logs.length ? logs.join("\n") : "点按钮后看时间顺序"}
        </pre>
      </div>

      <p className="jzzm-section__oral">
        口述：layout 绘前同步；effect 绘后异步；默认 effect。
      </p>
    </div>
  );
};

export default Q15;
