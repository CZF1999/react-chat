import React, { memo, useState } from "react";
import { Checkbox, Input, Tag } from "antd";
import type { CaseItem } from "../types";
import { RenderBadge, useRenderCount } from "./RenderBadge";

const STATUS_COLOR: Record<CaseItem["status"], string> = {
  draft: "default",
  review: "gold",
  published: "green",
  archived: "blue",
};

const STATUS_LABEL: Record<CaseItem["status"], string> = {
  draft: "草稿",
  review: "评审中",
  published: "已发布",
  archived: "已归档",
};

interface Props {
  item: CaseItem;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onRowClick: (item: CaseItem, e: React.MouseEvent) => void;
  rowStyle?: React.CSSProperties;
  showRenderCount?: boolean;
}

function CaseRowInner({
  item,
  selected,
  onToggleSelect,
  onRowClick,
  rowStyle,
  showRenderCount,
}: Props) {
  const renders = useRenderCount();
  const [localNote, setLocalNote] = useState("");

  return (
    <tr
      className="jzzm-rev-row"
      style={rowStyle}
      onClick={(e) => onRowClick(item, e)}
    >
      <td onClick={(e) => e.stopPropagation()}>
        <Checkbox
          checked={selected}
          onChange={() => onToggleSelect(item.id)}
        />
      </td>
      <td>
        {item.id}
        {showRenderCount ? <RenderBadge count={renders} label="行" /> : null}
      </td>
      <td>{item.title}</td>
      <td>{item.owner}</td>
      <td>¥{item.amount.toFixed(2)}</td>
      <td>
        <Tag color={STATUS_COLOR[item.status]}>
          {STATUS_LABEL[item.status]}
        </Tag>
      </td>
      <td>{new Date(item.createdAt).toLocaleString()}</td>
      <td onClick={(e) => e.stopPropagation()}>
        <Input
          size="small"
          placeholder="本地备注(测 key)"
          value={localNote}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setLocalNote(e.target.value)
          }
        />
      </td>
    </tr>
  );
}

/** Q24：稳定 props 时跳过重渲 */
export const CaseRow = memo(CaseRowInner);
