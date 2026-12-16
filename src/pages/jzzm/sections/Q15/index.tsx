import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, Space } from "antd";

const Q15: React.FC = () => {
  const [count, setCount] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  const [trace, setTrace] = useState<string[]>([]);
  const chainRef = useRef(false);

  const push = (msg: string) => {
    const t = performance.now().toFixed(1);
    setLogs((prev) => [`[${t}ms] ${msg}`, ...prev].slice(0, 12));
  };

  const pushTrace = (msg: string) => {
    const t = performance.now().toFixed(1);
    setTrace((prev) => [`[${t}ms] ${msg}`, ...prev].slice(0, 12));
  };

  useLayoutEffect(() => {
    push("useLayoutEffect（绘前同步）");
    return () => push("layoutEffect cleanup");
  }, [count]);

  useEffect(() => {
    push("useEffect（绘后异步）");
    return () => push("effect cleanup");
  }, [count]);

  // 观察型：只读 a，不 setState → 一轮渲染后一次 effect
  useEffect(() => {
    pushTrace(`effect：观察到 a=${a}（不 setState）`);
  }, [a]);

  // 连锁型：仅在「事件 setA + 连锁」路径开启时，effect 里再 setB → 多一轮渲染
  useEffect(() => {
    if (!chainRef.current) return;
    chainRef.current = false;
    pushTrace(`effect：连锁 setB(${a})`);
    setB(a);
  }, [a]);

  useEffect(() => {
    if (b === 0) return;
    pushTrace(`第二轮：b 已更新为 ${b}`);
  }, [b]);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>
        <code>useEffect</code>：绘后异步（请求、订阅、日志）。
        <code>useLayoutEffect</code>：DOM 更新后、浏览器绘前同步（量 DOM、防闪烁）。
        默认用 effect，真有布局抖动再上 layout。
        <code>setCount</code>/<code>setState</code>：改状态触发渲染；
        <code>useEffect</code> 绘后响应依赖。默认在事件里更新；effect 里再
        setState 会多一轮，仅在真正副作用场景用。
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

      <div className="jzzm-demo" style={{ marginTop: 16 }}>
        <div className="jzzm-demo__label" style={{ marginBottom: 8 }}>
          setState vs useEffect：事件改状态 vs effect 里再 setState
        </div>
        <Space style={{ marginBottom: 12 }} wrap>
          <Button
            type="primary"
            onClick={() => {
              chainRef.current = false;
              pushTrace("事件：setA（仅观察，不连锁）");
              setA((c) => c + 1);
            }}
          >
            事件里 setA
          </Button>
          <Button
            onClick={() => {
              chainRef.current = true;
              pushTrace("事件：setA（开启 effect 连锁 setB）");
              setA((c) => c + 1);
            }}
          >
            事件 setA + effect 连锁 setB
          </Button>
          <Button onClick={() => setTrace([])}>清空对比日志</Button>
        </Space>
        <div className="jzzm-demo__row">
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--ok">a（事件直接改）= {a}</span>
            </div>
          </div>
          <div className="jzzm-demo__col">
            <div className="jzzm-demo__label">
              <span className="jzzm-pill jzzm-pill--warn">
                b（仅 effect 连锁改）= {b}
              </span>
            </div>
          </div>
        </div>
        <div className="jzzm-demo__label" style={{ marginTop: 8 }}>
          观察：只点「事件里 setA」→ 一轮；点「连锁」→ effect 再 setB，多一轮
        </div>
        <pre className="jzzm-code">
          {trace.length ? trace.join("\n") : "点上方按钮对比两路径的日志波次"}
        </pre>
      </div>

      <p className="jzzm-section__oral">
        口述：layout 绘前同步；effect 绘后异步；默认 effect。setState
        管数据；effect 管副作用；别用 effect 当「第二个 onClick」。
      </p>
    </div>
  );
};

export default Q15;
