import React, { useState } from "react";
import { Radio, Table, Typography } from "antd";

type ColKey = "id" | "name" | "status";

const COLUMN_CONFIG: {
  key: ColKey;
  title: string;
  dataIndex: ColKey;
  width?: number;
}[] = [
  { key: "id", title: "ID", dataIndex: "id", width: 60 },
  { key: "name", title: "名称", dataIndex: "name" },
  { key: "status", title: "状态", dataIndex: "status", width: 80 },
];

const DATA = [
  { id: 1, name: "RAG 问答", status: "开" },
  { id: 2, name: "上传文档", status: "关" },
];

const GOD = `// 上帝组件：搜索+表格+抽屉+权限+请求全在一个文件
function Page() {
  // 200+ 行 state / effect / JSX…
}`;

const SPLIT = `features/rag/
  components/   ← 展示
  hooks/        ← 数据与副作用
  api/          ← 请求
pages/rag/      ← 薄容器：拼装配置与布局`;

const Q36: React.FC = () => {
  const [visible, setVisible] = useState<ColKey[]>(["id", "name", "status"]);
  const [view, setView] = useState<"god" | "split">("split");

  const columns = COLUMN_CONFIG.filter((c) => visible.includes(c.key));

  return (
    <div className="jzzm-section">
      <p className="jzzm-section__point">
        <strong>要点：</strong>单一职责；容器/展示分离；配置驱动列与表单项；类型约束
        props；避免上帝组件；复杂功能用 feature 目录收拢。
      </p>

      <div className="jzzm-demo">
        <div className="jzzm-demo__label">配置驱动列（勾选即改表头）</div>
        <div style={{ marginBottom: 8 }}>
          {COLUMN_CONFIG.map((c) => (
            <label key={c.key} style={{ marginRight: 12 }}>
              <input
                type="checkbox"
                checked={visible.includes(c.key)}
                onChange={(e) => {
                  setVisible((prev) =>
                    e.target.checked
                      ? [...prev, c.key]
                      : prev.filter((k) => k !== c.key)
                  );
                }}
              />{" "}
              {c.title}
            </label>
          ))}
        </div>
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={DATA}
          columns={columns}
        />

        <div className="jzzm-demo__label" style={{ marginTop: 16 }}>
          上帝组件 vs feature 拆分
        </div>
        <Radio.Group
          value={view}
          onChange={(e) => setView(e.target.value)}
          optionType="button"
          options={[
            { label: "上帝组件", value: "god" },
            { label: "feature 拆分", value: "split" },
          ]}
          style={{ marginBottom: 8 }}
        />
        <pre className="jzzm-code">{view === "god" ? GOD : SPLIT}</pre>
        <Typography.Text type="secondary">
          本项目对照：features/rag/* vs 早期散落在 pages/ 的模块
        </Typography.Text>
      </div>

      <p className="jzzm-section__oral">
        口述：单一职责、容器/展示分离、配置驱动列；复杂域收进 feature。
      </p>
    </div>
  );
};

export default Q36;
