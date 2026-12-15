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

  /**
   * FILL:Q5 — 行内本地备注 useState("")，用于教学 key=index 时串台
   * 当前写死空字符串；请改成 useState。
   */
  const localNote = "";
  const setLocalNote = (_v: string) => {
    throw new Error("FILL Q5: localNote useState");
  };
  void useState;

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

/**
 * FILL:Q24 — 用 React.memo 包裹 OrderRowInner
 * 当前：export const OrderRow = OrderRowInner;
 */
export const OrderRow = OrderRowInner;
void memo;
