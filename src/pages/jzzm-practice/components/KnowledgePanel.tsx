import React, { useMemo } from "react";
import { Drawer, List, Typography } from "antd";
import { KNOWLEDGE, type KnowledgeItem } from "../data/knowledge";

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
  /**
   * FILL — 从 KNOWLEDGE.find(k => k.id === activeId) ?? null
   * 当前占位 null；补全后口述卡片才会显示详情。
   */
  const active: KnowledgeItem | null = useMemo(() => {
    void activeId;
    void KNOWLEDGE;
    // throw new Error("FILL: KnowledgePanel 按 activeId 查找");
    return null;
  }, [activeId]);

  return (
    <Drawer
      title="Q1–Q24 口述要点"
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
          <li>搜关键词（Q23 防抖 → Q17 cleanup → Q16 依赖）</li>
          <li>翻页（Q22 ref 闭包 / 教学对照 stale）</li>
          <li>新建订单（Q3/Q4 受控 + 非受控备注）</li>
          <li>切换主题（Q20 Context value 稳定）</li>
          <li>触发错误边界（Q8 类组件）</li>
          <li>开教学对照：key 串台 / memo 失效 / stale 翻页</li>
        </ol>
      </div>
    </Drawer>
  );
};
