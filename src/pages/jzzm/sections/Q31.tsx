import React, { useState } from "react";
import { Radio, Typography } from "antd";

type Choice = "local" | "context" | "zustand" | "rtk" | "rq";

const SCENES: { key: Choice; label: string; tip: string }[] = [
  {
    key: "local",
    label: "单组件 / 父子表单",
    tip: "用 useState（或提升到最近公共父）。别上全局。",
  },
  {
    key: "context",
    label: "小范围跨层、低频（主题）",
    tip: "Context：跨层传值，更新面别太大。",
  },
  {
    key: "zustand",
    label: "中大型客户端状态（会话列表）",
    tip: "Zustand：轻、选择器好用、boilerplate 少。",
  },
  {
    key: "rtk",
    label: "强规范 / 复杂异步流水线",
    tip: "Redux Toolkit：团队基建、时间旅行、thunk 流水线。",
  },
  {
    key: "rq",
    label: "服务端列表 / 详情缓存",
    tip: "React Query 更合适（服务端状态 ≠ 客户端 store）。",
  },
];

const Q31: React.FC = () => {
  const [scene, setScene] = useState<Choice>("zustand");
  const active = SCENES.find((s) => s.key === scene)!;

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>单组件/父子 → useState；小范围跨层低频 →
        Context；中大型客户端状态 → Zustand；强规范/复杂异步 → RTK；服务端缓存 →
        React Query。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">点选场景 → 推荐方案</div>
        <Radio.Group
          value={scene}
          onChange={(e) => setScene(e.target.value)}
          style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}
          options={SCENES.map((s) => ({ label: s.label, value: s.key }))}
        />
        <div className="jzzm-pill jzzm-pill--ok">{active.tip}</div>
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          本项目：聊天 Zustand；用户异步 thunk 用 RTK userSlice；主题演示用 Context。
        </Typography.Paragraph>
      </div>

      <p className="jzzm-section__oral">
        口述：按范围与更新频率选型；服务端状态别硬塞客户端 store。
      </p>
    </div>
  );
};

export default Q31;
