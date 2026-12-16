import { forwardRef, useImperativeHandle, useRef } from "react";
import { Button, Input, Select, Space } from "antd";
import type { InputRef } from "antd/es/input";
import type { CaseStatus } from "../types";
import { KnowledgeTag } from "./KnowledgeTag";

export interface FilterBarHandle {
  focusKeyword: () => void;
}

interface Props {
  keyword: string;
  status: CaseStatus | "";
  debouncedKeyword: string;
  onKeywordChange: (v: string) => void;
  onStatusChange: (v: CaseStatus | "") => void;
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

    useImperativeHandle(ref, () => ({
      focusKeyword: () => inputRef.current?.focus(),
    }));

    return (
      <div className="jzzm-rev-card jzzm-rev-hotspot" data-area="filter">
        <div className="jzzm-rev-card__head">
          <span>
            筛选（防抖后: {debouncedKeyword || "空"}）
          </span>
          <KnowledgeTag
            visible={annotate}
            ids={["Q3", "Q4", "Q16", "Q17", "Q18", "Q21", "Q23", "Q29"]}
            onPick={onPickKnowledge}
          />
        </div>
        <Space wrap>
          <Input
            ref={inputRef}
            allowClear
            style={{ width: 220 }}
            placeholder="标题 / 编号 / 负责人"
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
          />
          <Select
            allowClear
            style={{ width: 140 }}
            placeholder="状态"
            value={status || undefined}
            onChange={(v) => onStatusChange((v as CaseStatus) || "")}
            options={[
              { value: "draft", label: "草稿" },
              { value: "review", label: "评审中" },
              { value: "published", label: "已发布" },
              { value: "archived", label: "已归档" },
            ]}
          />
          <Button onClick={onReset}>重置</Button>
        </Space>
      </div>
    );
  },
);
