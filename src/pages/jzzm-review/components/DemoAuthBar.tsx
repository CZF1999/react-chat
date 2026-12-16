import React, { useMemo, useState } from "react";
import { Button, Input, Space, Tag, Typography } from "antd";
import { KnowledgeTag } from "./KnowledgeTag";

export const DEMO_TOKEN_KEY = "jzzm_review_demo_token";

interface Props {
  annotate: boolean;
  onPickKnowledge: (id: string) => void;
  onGateChange: (ok: boolean) => void;
}

/** Q28：页内 demo 门禁，不改全局 RequireAuth */
export const DemoAuthBar: React.FC<Props> = ({
  annotate,
  onPickKnowledge,
  onGateChange,
}) => {
  const [url, setUrl] = useState("/jzzm-review?token=demo-abc&tab=1");
  const [log, setLog] = useState("");
  const gateOk = useMemo(() => !!localStorage.getItem(DEMO_TOKEN_KEY), [log]);

  const simulateEnter = () => {
    try {
      const u = new URL(url, "http://demo.local");
      const urlToken =
        u.searchParams.get("token") || u.searchParams.get("val");
      const localToken = localStorage.getItem(DEMO_TOKEN_KEY);

      if (urlToken) {
        localStorage.setItem(DEMO_TOKEN_KEY, urlToken);
        u.searchParams.delete("token");
        u.searchParams.delete("val");
        const cleaned = u.pathname + (u.search ? u.search : "");
        setUrl(cleaned);
        setLog(`URL token → localStorage，清 query → ${cleaned}`);
        onGateChange(true);
        return;
      }
      if (localToken) {
        setLog(`已有本地 token，放行`);
        onGateChange(true);
        return;
      }
      setLog("无 token → 门禁拦截（页内遮罩）");
      onGateChange(false);
    } catch {
      setLog("URL 解析失败");
      onGateChange(false);
    }
  };

  const clearDemo = () => {
    localStorage.removeItem(DEMO_TOKEN_KEY);
    setUrl("/jzzm-review?token=demo-abc&tab=1");
    setLog("已清 demo token");
    onGateChange(false);
  };

  return (
    <div className="jzzm-rev-card jzzm-rev-hotspot" data-area="auth">
      <div className="jzzm-rev-card__head">
        <span>
          页内鉴权演示{" "}
          <Tag color={gateOk ? "success" : "warning"}>
            {gateOk ? "已放行" : "未放行"}
          </Tag>
        </span>
        <KnowledgeTag
          visible={annotate}
          ids={["Q28"]}
          onPick={onPickKnowledge}
        />
      </div>
      <Space wrap>
        <Input
          style={{ width: 320 }}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <Button type="primary" onClick={simulateEnter}>
          模拟进入
        </Button>
        <Button onClick={clearDemo}>清除 token</Button>
      </Space>
      {log ? (
        <Typography.Paragraph type="secondary" style={{ margin: "8px 0 0" }}>
          {log}
        </Typography.Paragraph>
      ) : null}
    </div>
  );
};
