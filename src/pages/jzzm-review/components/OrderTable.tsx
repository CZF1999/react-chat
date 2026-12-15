import React, { useLayoutEffect, useRef, useState } from "react";
import { Empty, Pagination, Spin, Typography } from "antd";
import type { TablePaginationConfig } from "antd/es/table";
import type { Order } from "../types";
import { OrderRow } from "./OrderRow";
import { KnowledgeTag } from "./KnowledgeTag";

interface Props {
  loading: boolean;
  dataSource: Order[];
  selectedIds: Set<string>;
  pagination: TablePaginationConfig;
  useIndexKey: boolean;
  unstableProps: boolean;
  showRenderCount: boolean;
  onToggleSelect: (id: string) => void;
  onRowClick: (order: Order, e: React.MouseEvent) => void;
  onPageChange: (pagination: TablePaginationConfig) => void;
  annotate: boolean;
  onPickKnowledge: (id: string) => void;
}

export const OrderTable: React.FC<Props> = ({
  loading,
  dataSource,
  selectedIds,
  pagination,
  useIndexKey,
  unstableProps,
  showRenderCount,
  onToggleSelect,
  onRowClick,
  onPageChange,
  annotate,
  onPickKnowledge,
}) => {
  const headRef = useRef<HTMLTableSectionElement | null>(null);
  const [headHeight, setHeadHeight] = useState(0);

  // Q15：DOM 更新后、绘前同步量高度
  useLayoutEffect(() => {
    if (headRef.current) {
      setHeadHeight(headRef.current.getBoundingClientRect().height);
    }
  }, [dataSource, loading]);

  const total = pagination.total ?? 0;
  const isEmpty = !loading && dataSource.length === 0;

  return (
    <div className="jzzm-rev-card jzzm-rev-hotspot" data-area="table">
      <div className="jzzm-rev-card__head">
        <span>
          订单表
          <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
            表头高度(layoutEffect): {headHeight.toFixed(0)}px
          </Typography.Text>
        </span>
        <KnowledgeTag
          visible={annotate}
          ids={["Q5", "Q6", "Q7", "Q9", "Q10", "Q15", "Q19", "Q22", "Q24"]}
          onPick={onPickKnowledge}
        />
      </div>

      <Spin spinning={loading}>
        {/* Q7：安全条件渲染，不用 total && */}
        {isEmpty ? (
          <Empty description="暂无订单" />
        ) : dataSource.length > 0 ? (
          <div className="jzzm-rev-table-wrap">
            <table className="jzzm-rev-table">
              <thead ref={headRef}>
                <tr>
                  <th style={{ width: 48 }} />
                  <th>订单号</th>
                  <th>商品</th>
                  <th>金额</th>
                  <th>状态</th>
                  <th>创建时间</th>
                  <th>本地备注</th>
                </tr>
              </thead>
              <tbody>
                {dataSource.map((order, index) => (
                  <OrderRow
                    key={useIndexKey ? String(index) : order.id}
                    order={order}
                    selected={selectedIds.has(order.id)}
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
