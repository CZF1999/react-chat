import React, { lazy, Suspense, useMemo } from "react";
import { Alert, Spin, Tabs } from "antd";
import type { WorkbenchTab } from "../types";
import { KnowledgeTag } from "./KnowledgeTag";

const HeavyPanel = lazy(() => import("./HeavyPanel"));

const WHITELIST: Record<string, string> = {
  list: "案例列表",
  heavy: "重面板(lazy)",
};

interface Props {
  active: WorkbenchTab;
  onChange: (key: string) => void;
  allowAnyPath: boolean;
  annotate: boolean;
  onPickKnowledge: (id: string) => void;
  listSlot: React.ReactNode;
}

/** Q26/Q27：白名单 Tab + lazy 重面板 */
export const WorkbenchTabs: React.FC<Props> = ({
  active,
  onChange,
  allowAnyPath,
  annotate,
  onPickKnowledge,
  listSlot,
}) => {
  const danger = useMemo(() => {
    if (WHITELIST[active]) return null;
    if (allowAnyPath) {
      return `教学：未登记 path「${active}」被允许动态加载（危险）`;
    }
    return `未登记 path「${active}」→ 占位（白名单拦截）`;
  }, [active, allowAnyPath]);

  const items = [
    {
      key: "list",
      label: WHITELIST.list,
      children: listSlot,
    },
    {
      key: "heavy",
      label: WHITELIST.heavy,
      children: (
        <Suspense fallback={<Spin tip="加载重面板..." />}>
          <HeavyPanel />
        </Suspense>
      ),
    },
  ];

  if (allowAnyPath && !WHITELIST[active] && active !== "list" && active !== "heavy") {
    items.push({
      key: active,
      label: `动态:${active}`,
      children: (
        <Alert
          type="error"
          showIcon
          message="危险映射"
          description={`任意 path「${active}」不应直接当路由组件源。`}
        />
      ),
    });
  }

  return (
    <div className="jzzm-rev-hotspot" data-area="tabs">
      <div className="jzzm-rev-card__head" style={{ marginBottom: 8 }}>
        <span>工作台（白名单菜单）</span>
        <KnowledgeTag
          visible={annotate}
          ids={["Q26", "Q27"]}
          onPick={onPickKnowledge}
        />
      </div>
      {danger && active !== "list" && active !== "heavy" ? (
        <Alert
          style={{ marginBottom: 8 }}
          type={allowAnyPath ? "error" : "warning"}
          showIcon
          message={danger}
        />
      ) : null}
      <Tabs
        activeKey={
          WHITELIST[active] || allowAnyPath ? active : "list"
        }
        onChange={onChange}
        items={items}
      />
    </div>
  );
};
