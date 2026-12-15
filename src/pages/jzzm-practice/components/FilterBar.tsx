import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { Button, Input, Select, Space } from "antd";
import type { InputRef } from "antd/es/input";
import type { OrderStatus } from "../types";
import { KnowledgeTag } from "./KnowledgeTag";

export interface FilterBarHandle {
  focusKeyword: () => void;
}

interface Props {
  keyword: string;
  status: OrderStatus | "";
  debouncedKeyword: string;
  onKeywordChange: (v: string) => void;
  onStatusChange: (v: OrderStatus | "") => void;
  onReset: () => void;
  annotate: boolean;
  onPickKnowledge: (id: string) => void;
}

export const FilterBar = forwardRef<FilterBarHandle, Props>(
  function FilterBar(
    {
      keyword,
      status,
      debouncedKeyword,
      onKeywordChange,
      onStatusChange,
      onReset,
      annotate,
      onPickKnowledge,
    },
    ref,
  ) {
    const inputRef = useRef<InputRef>(null);

    /**
     * FILL:Q18 — useImperativeHandle 暴露 focusKeyword: () => inputRef.current?.focus()
     */
    useImperativeHandle(ref, () => ({
      focusKeyword: () => {
        throw new Error("FILL Q18: focusKeyword → inputRef.current?.focus()");
      },
    }));

    return (
      <div className="jzzm-rev-card jzzm-rev-hotspot" data-area="filter">
        <div className="jzzm-rev-card__head">
          <span>筛选栏（受控 + 防抖）</span>
          <KnowledgeTag
            visible={annotate}
            ids={["Q3", "Q4", "Q16", "Q17", "Q18", "Q21", "Q23"]}
            onPick={onPickKnowledge}
          />
        </div>
        <Space wrap>
          {/* FILL:Q4 — Input 受控：value={keyword} onChange 调 onKeywordChange */}
          <Input
            ref={inputRef}
            style={{ width: 220 }}
            allowClear
            placeholder="商品名 / 订单号"
            // value={???}
            // onChange={???}
            onChange={() => {
              throw new Error("FILL Q4: Input 受控 value + onChange");
            }}
          />
          <Select
            style={{ width: 140 }}
            allowClear
            placeholder="状态"
            value={status || undefined}
            onChange={(v) => onStatusChange((v as OrderStatus) || "")}
            options={[
              { value: "pending", label: "待支付" },
              { value: "paid", label: "已支付" },
              { value: "shipped", label: "已发货" },
              { value: "cancelled", label: "已取消" },
            ]}
          />
          <Button onClick={onReset}>重置</Button>
        </Space>
        <div className="jzzm-rev-muted" style={{ marginTop: 8 }}>
          即时：{keyword || "（空）"} → 防抖后：{debouncedKeyword || "（空）"}
        </div>
      </div>
    );
  },
);
