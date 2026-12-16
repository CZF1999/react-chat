import React from "react";
import { Collapse, Typography } from "antd";
import { KnowledgeTag } from "./KnowledgeTag";

const LAYERED = `jzzm-review/
  index.tsx          ← pages：薄编排
  components/        ← 通用/页内 UI
  mock/casesApi.ts   ← api
  store/             ← 客户端状态
  hooks/             ← 横切
  config/            ← 列配置（Q36）
  data/knowledge.ts  ← 口述数据`;

interface Props {
  annotate: boolean;
  onPickKnowledge: (id: string) => void;
  jsxPreview: string;
}

/** Q25 / Q35 / Q2 / Q36 辅助折叠 */
export const ArchPanel: React.FC<Props> = ({
  annotate,
  onPickKnowledge,
  jsxPreview,
}) => {
  return (
    <div className="jzzm-rev-hotspot" data-area="arch">
      <Collapse
        size="small"
        items={[
          {
            key: "layer",
            label: (
              <span>
                Q25 分层示意
                <KnowledgeTag
                  visible={annotate}
                  ids={["Q25", "Q36"]}
                  onPick={onPickKnowledge}
                />
              </span>
            ),
            children: <pre className="jzzm-rev-jsx">{LAYERED}</pre>,
          },
          {
            key: "eng",
            label: (
              <span>
                Q35 工程化清单
                <KnowledgeTag
                  visible={annotate}
                  ids={["Q35"]}
                  onPick={onPickKnowledge}
                />
              </span>
            ),
            children: (
              <ul className="jzzm-rev-checklist" style={{ margin: 0 }}>
                <li>开发：Vite HMR</li>
                <li>规范：ESLint + TypeScript + `@/` 别名</li>
                <li>质量：Vitest + RootErrorBoundary</li>
                <li>构建：拆包 / hash 资源</li>
              </ul>
            ),
          },
          {
            key: "jsx",
            label: (
              <span>
                Q2 JSX 编译示意
                <KnowledgeTag
                  visible={annotate}
                  ids={["Q1", "Q2"]}
                  onPick={onPickKnowledge}
                />
              </span>
            ),
            children: <pre className="jzzm-rev-jsx">{jsxPreview}</pre>,
          },
        ]}
      />
      <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
        容器（index）编排；展示（CaseTable）吃列配置；业务请求在 mock/api。
      </Typography.Paragraph>
    </div>
  );
};
