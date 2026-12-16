import React, { useState } from "react";
import { Collapse, Typography } from "antd";

const ITEMS = [
  {
    key: "vite",
    label: "Vite 开发 & 构建",
    children: (
      <pre className="jzzm-code">{`开发：原生 ESM 快；生产：压缩、拆包、hash 文件名。
对照：vite.config.ts`}</pre>
    ),
  },
  {
    key: "alias",
    label: "路径别名 @",
    children: (
      <pre className="jzzm-code">{`import x from '@/hooks/useTablePage'
对照：vite.config.ts resolve.alias + tsconfig paths`}</pre>
    ),
  },
  {
    key: "lint",
    label: "ESLint + TypeScript",
    children: (
      <pre className="jzzm-code">{`规范与类型门禁，减少低级错误进主分支。
对照：eslint.config.js、tsconfig`}</pre>
    ),
  },
  {
    key: "test",
    label: "单测 Vitest",
    children: (
      <pre className="jzzm-code">{`钩子/工具函数可测，如 useTablePage.test.ts。
对照：vitest 配置 + *.test.ts`}</pre>
    ),
  },
  {
    key: "err",
    label: "错误边界 & 上报",
    children: (
      <pre className="jzzm-code">{`Error Boundary 兜白屏；关键错误上报。
对照：RootErrorBoundary、reportClientError`}</pre>
    ),
  },
];

const Q35: React.FC = () => {
  const [active, setActive] = useState<string | string[]>(["vite"]);

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>开发 Vite 快；生产压缩拆包 hash；规范 ESLint/TS/别名/环境变量；质量单测、错误边界、基础监控。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">工程化 Checklist（点开对照本项目）</div>
        <Collapse
          activeKey={active}
          onChange={setActive}
          items={ITEMS}
          size="small"
        />
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          面试可按「开发体验 → 规范 → 质量」三条线讲。
        </Typography.Paragraph>
      </div>

      <p className="jzzm-section__oral">
        口述：Vite 快+拆包；ESLint/TS/别名；Vitest 与错误边界保底。
      </p>
    </div>
  );
};

export default Q35;
