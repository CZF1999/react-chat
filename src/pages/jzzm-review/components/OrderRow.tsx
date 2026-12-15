import React, { memo, useState } from "react";
import { Checkbox, Input, Tag } from "antd";
import type { Order } from "../types";
import { RenderBadge, useRenderCount } from "./RenderBadge";

const STATUS_COLOR: Record<Order["status"], string> = {
  pending: "gold",
  paid: "blue",
  shipped: "green",
  cancelled: "default",
};

const STATUS_LABEL: Record<Order["status"], string> = {
  pending: "待支付",
  paid: "已支付",
  shipped: "已发货",
  cancelled: "已取消",
};

interface Props {
  order: Order;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onRowClick: (order: Order, e: React.MouseEvent) => void;
  /** 教学：不稳定 style 使 memo 失效 */
  rowStyle?: React.CSSProperties;
  showRenderCount?: boolean;
}

function OrderRowInner({
  order,
  selected,
  onToggleSelect,
  onRowClick,
  rowStyle,
  showRenderCount,
}: Props) {
  const renders = useRenderCount();
  // Q5 教学：本地备注 state，插头后若 key=index 会串台
  const [localNote, setLocalNote] = useState("");

  return (
    <tr
      className="jzzm-rev-row"
      style={rowStyle}
      onClick={(e) => onRowClick(order, e)}
    >
      <td onClick={(e) => e.stopPropagation()}>
        <Checkbox
          checked={selected}
          onChange={() => onToggleSelect(order.id)}
        />
      </td>
      <td>
        {order.id}
        {showRenderCount ? <RenderBadge count={renders} label="行" /> : null}
      </td>
      <td>{order.productName}</td>
      <td>¥{order.amount.toFixed(2)}</td>
      <td>
        <Tag color={STATUS_COLOR[order.status]}>
          {STATUS_LABEL[order.status]}
        </Tag>
      </td>
      <td>{new Date(order.createdAt).toLocaleString()}</td>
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
export const OrderRow = memo(OrderRowInner);
