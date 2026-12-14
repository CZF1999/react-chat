import React, { useCallback, useEffect, useState } from "react";
import { Button, Space, Switch } from "antd";

function Ticker({ onLog }: { onLog: (msg: string) => void }) {
  useEffect(() => {
    onLog("effect：启动定时器");
    const id = window.setInterval(() => {
      onLog("tick…");
    }, 1000);
    return () => {
      clearInterval(id);
      onLog("cleanup：clearInterval（卸载或依赖变化前）");
    };
  }, [onLog]);

  return <div className="jzzm-pill jzzm-pill--ok">Ticker 已挂载</div>;
}

const Q17: React.FC = () => {
  const [on, setOn] = useState(true);
  const [logs, setLogs] = useState<string[]>([]);

  const onLog = useCallback((msg: string) => {
    const t = new Date().toLocaleTimeString();
    setLogs((prev) => [`[${t}] ${msg}`, ...prev].slice(0, 14));
  }, []);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>cleanup 清定时器、取消订阅、abort 请求、移除监听。
        组件卸载或依赖变化重跑前会先执行 cleanup（对照 useDebounce 的
        clearTimeout）。
      </p>

      <div className="jzzm-demo">
        <Space style={{ marginBottom: 12 }}>
          <span>挂载 Ticker</span>
          <Switch checked={on} onChange={setOn} />
          <Button onClick={() => setLogs([])}>清空日志</Button>
        </Space>
        {on ? <Ticker onLog={onLog} /> : <div>Ticker 已卸载</div>}
        <pre className="jzzm-code" style={{ marginTop: 12 }}>
          {logs.length ? logs.join("\n") : "开关子组件，观察 cleanup"}
        </pre>
      </div>

      <p className="jzzm-section__oral">
        口述：副作用必清理；卸载/重跑前先 cleanup，防泄漏。
      </p>
    </div>
  );
};

export default Q17;
