import React, { useLayoutEffect, useRef, useState } from "react";
import { Empty, Pagination, Spin, Typography } from "antd";
import type { TablePaginationConfig } from "antd/es/table";
import type { CaseItem } from "../types";
import { CASE_COLUMNS } from "../config/tableColumns";
import { CaseRow } from "./CaseRow";
import { KnowledgeTag } from "./KnowledgeTag";

interface Props {
  loading: boolean;
  dataSource: CaseItem[];
  selectedIds: Set<string>;
  pagination: TablePaginationConfig;
  useIndexKey: boolean;
  unstableProps: boolean;
  dense: boolean;
  showRenderCount: boolean;
  onToggleSelect: (id: string) => void;
  onRowClick: (item: CaseItem, e: React.MouseEvent) => void;
  onPageChange: (pagination: TablePaginationConfig) => void;
  annotate: boolean;
  onPickKnowledge: (id: string) => void;
}

/** Q36：展示组件，列来自配置；容器不写死表头文案 */
export const CaseTable: React.FC<Props> = ({
  loading,
  dataSource,
  selectedIds,
  pagination,
  useIndexKey,
  unstableProps,
  dense,
  showRenderCount,
  onToggleSelect,
  onRowClick,
  onPageChange,
  annotate,
  onPickKnowledge,
}) => {
  const headRef = useRef<HTMLTableSectionElement | null>(null);
  const [headHeight, setHeadHeight] = useState(0);

  useLayoutEffect(() => {
    if (headRef.current) {
      setHeadHeight(headRef.current.getBoundingClientRect().height);
    }
  }, [dataSource, loading, dense]);

  const total = pagination.total ?? 0;
  const isEmpty = !loading && dataSource.length === 0;

  return (
    <div className="jzzm-rev-card jzzm-rev-hotspot" data-area="table">
      <div className="jzzm-rev-card__head">
        <span>
          案例表
          <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
            表头高度(layoutEffect): {headHeight.toFixed(0)}px
            {dense ? " · 紧凑" : ""}
          </Typography.Text>
        </span>
        <KnowledgeTag
          visible={annotate}
          ids={[
            "Q5",
            "Q6",
            "Q7",
            "Q9",
            "Q10",
            "Q15",
            "Q19",
            "Q22",
            "Q24",
            "Q29",
            "Q30",
            "Q34",
            "Q36",
          ]}
          onPick={onPickKnowledge}
        />
      </div>

      <Spin spinning={loading}>
        {isEmpty ? (
          <Empty description="暂无案例" />
        ) : dataSource.length > 0 ? (
          <div className="jzzm-rev-table-wrap">
            <table
              className={`jzzm-rev-table${dense ? " jzzm-rev-table--dense" : ""}`}
            >
              <thead ref={headRef}>
                <tr>
                  {CASE_COLUMNS.map((col) => (
                    <th key={col.key} style={{ width: col.width }}>
                      {col.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dataSource.map((item, index) => (
                  <CaseRow
                    key={useIndexKey ? String(index) : item.id}
                    item={item}
                    selected={selectedIds.has(item.id)}
                    onToggleSelect={onToggleSelect}
                    onRowClick={onRowClick}
                    showRenderCount={showRenderCount}
                    rowStyle={
                      unstableProps
                        ? { background: index % 2 ? "#fafafa" : "#fff" }
                        : undefined
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Spin>

      {total > 0 ? (
        <div className="jzzm-rev-pager">
          <Pagination
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={total}
            showSizeChanger
            showTotal={(t) => `共 ${t} 条`}
            onChange={(page, pageSize) =>
              onPageChange({ current: page, pageSize })
            }
          />
        </div>
      ) : null}
    </div>
  );
};
