import React, { useMemo } from "react";
import { Drawer, List, Typography } from "antd";
import { KNOWLEDGE } from "../data/knowledge";

interface Props {
  open: boolean;
  activeId: string | null;
  onClose: () => void;
  onPick: (id: string) => void;
}

export const KnowledgePanel: React.FC<Props> = ({
  open,
  activeId,
  onClose,
  onPick,
}) => {
  const active = useMemo(
    () => KNOWLEDGE.find((k) => k.id === activeId) ?? null,
    [activeId],
  );

  return (
    <Drawer
      title="Q1–Q36 口述要点"
      placement="right"
      width={360}
      open={open}
      onClose={onClose}
    >
      {active && (
        <div className="jzzm-rev-oral-card">
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {active.id} · {active.title}
          </Typography.Title>
          <p className="jzzm-rev-oral">{active.oral}</p>
        </div>
      )}
      <List
        size="small"
        dataSource={KNOWLEDGE}
        renderItem={(item) => (
          <List.Item
            className={
              item.id === activeId
                ? "jzzm-rev-kitem jzzm-rev-kitem--on"
                : "jzzm-rev-kitem"
            }
            onClick={() => onPick(item.id)}
            style={{ cursor: "pointer" }}
          >
            <Typography.Text strong>{item.id}</Typography.Text>
            <Typography.Text type="secondary"> {item.title}</Typography.Text>
          </List.Item>
        )}
      />
      <div className="jzzm-rev-checklist">
        <Typography.Text strong>口述检查清单</Typography.Text>
        <ol>
          <li>门禁 demo（Q28）→ 放行后操作列表</li>
          <li>搜关键词（Q23 防抖 → Q17 abort → Q29/Q30）</li>
          <li>翻页（Q22 ref / 教学 stale）</li>
          <li>新建案例（Q3/Q4）· JatButton 删除（Q33/Q34）</li>
          <li>Zustand 选中 / RTK-like 拉用户（Q31/Q32）</li>
          <li>Tab 重面板 lazy（Q26）· 白名单（Q27）</li>
          <li>主题 Context（Q20）· Error Boundary（Q8）</li>
          <li>开教学对照复现 ≥3 坑</li>
        </ol>
      </div>
    </Drawer>
  );
};
