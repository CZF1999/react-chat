import React, { useMemo, useState } from "react";
import { Button, Input, Space, Typography } from "antd";

const DEMO_KEY = "jzzm_demo_token";

const Q28: React.FC = () => {
  const [url, setUrl] = useState("/app?token=abc123&tab=1");
  const [log, setLog] = useState<string[]>([]);
  const [gateOk, setGateOk] = useState(() => !!localStorage.getItem(DEMO_KEY));

  const push = (line: string) => setLog((prev) => [...prev.slice(-6), line]);

  const simulateEnter = () => {
    try {
      const u = new URL(url, "http://demo.local");
      const urlToken = u.searchParams.get("token") || u.searchParams.get("val");
      const localToken = localStorage.getItem(DEMO_KEY);

      if (urlToken) {
        localStorage.setItem(DEMO_KEY, urlToken);
        u.searchParams.delete("token");
        u.searchParams.delete("val");
        const cleaned = u.pathname + (u.search ? u.search : "");
        setUrl(cleaned);
        push(`URL token → localStorage，replace 清 query → ${cleaned}`);
        setGateOk(true);
        return;
      }

      if (localToken) {
        push(`已有本地 token，放行（${localToken.slice(0, 8)}…）`);
        setGateOk(true);
        return;
      }

      push("无 token → Navigate /login（门禁）");
      setGateOk(false);
    } catch {
      push("URL 解析失败");
      setGateOk(false);
    }
  };

  const clearDemo = () => {
    localStorage.removeItem(DEMO_KEY);
    setGateOk(false);
    setUrl("/app?token=abc123&tab=1");
    push("已清 demo token，重置 URL");
  };

  const status = useMemo(
    () =>
      gateOk ? (
        <span className="jzzm-pill jzzm-pill--ok">已通过门禁 · Outlet</span>
      ) : (
        <span className="jzzm-pill jzzm-pill--warn">未登录 · 拦截</span>
      ),
    [gateOk]
  );

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>路由守卫看 token；无 token 跳登录。URL 带 token
        要落到本地并尽快从地址栏清掉。真正权限以后端为准；前端隐藏按钮只是体验。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">模拟地址栏（教学用独立 key，不改真实 token）</div>
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          style={{ marginBottom: 8, fontFamily: "monospace" }}
        />
        <Space wrap style={{ marginBottom: 12 }}>
          <Button type="primary" onClick={simulateEnter}>
            进入 RequireAuth
          </Button>
          <Button onClick={clearDemo}>重置演示</Button>
          {status}
        </Space>
        <pre className="jzzm-code">
          {log.length ? log.join("\n") : "（操作后看日志）"}
        </pre>
        <Typography.Text type="secondary">
          本项目对照：src/router/index.tsx 里 RequireAuth（URL token →
          localStorage + replace 清 query）
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：门禁看 token；URL token 落盘并清 query；权限以后端为准。
      </p>
    </div>
  );
};

export default Q28;
