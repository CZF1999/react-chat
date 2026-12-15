import React, { useState } from "react";
import { Radio, Typography } from "antd";

const SCATTERED = `src/
  pages/
    chat/index.tsx      ← API + UI + 状态全堆一起
    rag/index.tsx
    list/index.tsx
  utils/`;

const LAYERED = `src/
  pages/          ← 路由页面编排（薄）
  components/     ← 通用 UI
  features/rag/   ← 业务域（页面+组件+api）
  hooks/          ← 横切能力
  store/
  api/
  utils/`;

const Q25: React.FC = () => {
  const [mode, setMode] = useState<"scattered" | "layered">("layered");

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>pages 薄编排；components 通用 UI；features
        业务内聚；hooks / store / api / utils 横切。原则：页面薄、业务内聚、API 与 UI
        解耦。
      </p>

      <div className="jzzm-demo">
        <Radio.Group
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          optionType="button"
          options={[
            { label: "散落 pages", value: "scattered" },
            { label: "分层（推荐）", value: "layered" },
          ]}
          style={{ marginBottom: 12 }}
        />
        <pre className="jzzm-code">
          {mode === "scattered" ? SCATTERED : LAYERED}
        </pre>
        <Typography.Text type="secondary">
          本项目对照：pages/ + features/rag/ + components/Chat/ + hooks/ + store/
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：页面薄、业务进 feature、横切进 hooks/store/api；别把接口写死在 JSX。
      </p>
    </div>
  );
};

export default Q25;
