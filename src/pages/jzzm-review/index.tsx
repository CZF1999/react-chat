import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button, Collapse, Space, Switch, Tag, Typography, message } from "antd";
import type { TablePaginationConfig } from "antd/es/table";
import { useDebounce } from "@/hooks/useDebounce";
import { useTablePage } from "@/hooks/useTablePage";
import { ThemeProvider, useReviewTheme } from "./context/ThemeContext";
import { useToggle } from "./hooks/useToggle";
import { createOrder, fetchOrders } from "./mock/ordersApi";
import type { Order, OrderStatus, SearchParams, TeachMode } from "./types";
import { FilterBar, type FilterBarHandle } from "./components/FilterBar";
import { CreateDrawer } from "./components/CreateDrawer";
import { OrderTable } from "./components/OrderTable";
import { StatCard } from "./components/StatCard";
import { KnowledgePanel } from "./components/KnowledgePanel";
import { KnowledgeTag } from "./components/KnowledgeTag";
import {
  BoomChild,
  OrderErrorBoundary,
} from "./components/OrderErrorBoundary";
import "./index.less";

const DEFAULT_TEACH: TeachMode = {
  badKey: false,
  unstableProps: false,
  stalePaging: false,
};

function ReviewPageInner() {
  const { theme, toggleTheme } = useReviewTheme();
  const annotate = useToggle(true);
  const teachOpen = useToggle(false);
  const drawer = useToggle(false);
  const knowledgeOpen = useToggle(false);

  const [activeKnowledge, setActiveKnowledge] = useState<string | null>("Q23");
  const [teach, setTeach] = useState<TeachMode>(DEFAULT_TEACH);
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [tick, setTick] = useState(0);
  const [batchDemo, setBatchDemo] = useState(0);
  const [boom, setBoom] = useState(false);
  const [boundaryKey, setBoundaryKey] = useState(0);
  const [lastEvent, setLastEvent] = useState("");

  const filterRef = useRef<FilterBarHandle>(null);
  const abortRef = useRef<AbortController | null>(null);
  const latestKeywordRef = useRef(keyword);
  latestKeywordRef.current = keyword;

  /** Q22 教学：开启 stale 的瞬间冻结搜索条件 */
  const frozenSearchRef = useRef<SearchParams>({ keyword: "", status: "" });

  const debouncedKeyword = useDebounce(keyword, 400);

  // Q17：新请求前 abort 旧请求；AbortError 向上抛，hook catch 后不覆盖列表
  const fetchApi = useCallback(async (params: SearchParams) => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    return fetchOrders(params, ac.signal);
  }, []);

  const { loading, dataSource, pagination, fetchData, handleTableChange } =
    useTablePage<Order, SearchParams>({
      fetchApi,
      defaultPageSize: 10,
    });

  // Q13：Hooks 全在顶层；条件只挡 UI
  useEffect(() => {
    fetchData({
      keyword: debouncedKeyword,
      status,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 以防抖关键字与状态为准
  }, [debouncedKeyword, status]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (teach.stalePaging) {
      frozenSearchRef.current = { keyword: debouncedKeyword, status };
    }
    // 仅在打开开关时冻结
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teach.stalePaging]);

  const stats = useMemo(() => {
    let paid = 0;
    let amount = 0;
    for (const row of dataSource) {
      amount += row.amount;
      if (row.status === "paid" || row.status === "shipped") paid += 1;
    }
    return {
      pageCount: dataSource.length,
      paid,
      amount: amount.toFixed(2),
      selected: selectedIds.length,
    };
  }, [dataSource, selectedIds.length]);

  const handlePage = useCallback(
    (next: TablePaginationConfig) => {
      if (!teach.stalePaging) {
        handleTableChange(next);
        return;
      }
      // Q22 教学：翻页故意不读最新搜索，先把 ref 写回冻结值再翻页
      message.warning(
        `教学：翻页仍用冻结条件「${frozenSearchRef.current.keyword || "空"}」`,
      );
      fetchData(frozenSearchRef.current);
      window.setTimeout(() => {
        handleTableChange({
          current: next.current,
          pageSize: next.pageSize,
        });
      }, 0);
    },
    [teach.stalePaging, handleTableChange, fetchData],
  );

  const openKnowledge = knowledgeOpen.setTrue;
  const pickKnowledge = useCallback(
    (id: string) => {
      setActiveKnowledge(id);
      openKnowledge();
    },
    [openKnowledge],
  );

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const onRowClick = useCallback((order: Order, e: React.MouseEvent) => {
    const native = e.nativeEvent;
    setLastEvent(
      `type=${e.type}; nativeEvent=${native.constructor.name}; order=${order.id}`,
    );
  }, []);

  const onResetFilters = () => {
    setKeyword("");
    setStatus("");
    setSelectedIds([]);
  };

  const onCreate = (payload: {
    productName: string;
    amount: number;
    status: OrderStatus;
    remark?: string;
  }) => {
    createOrder(payload);
    fetchData({
      keyword: debouncedKeyword,
      status,
    });
    message.success("已新建订单");
  };

  const runBatchDemo = () => {
    setBatchDemo((v) => v + 1);
    setBatchDemo((v) => v + 1);
    setTick((t) => t + 1);
  };

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const unstableStatStyle = teach.unstableProps
    ? { outline: "1px dashed #faad14" }
    : undefined;

  const unstableStatClick = teach.unstableProps
    ? () => message.info("每次渲染新 onClick，memo 易失效")
    : undefined;

  const jsxPreview = useMemo(
    () =>
      JSON.stringify(
        {
          type: "StatCard",
          props: { title: "本页条数", value: stats.pageCount },
        },
        null,
        2,
      ),
    [stats.pageCount],
  );

  return (
    <div className={`jzzm-rev ${theme === "dark" ? "jzzm-rev--dark" : ""}`}>
      <div className="jzzm-rev-header jzzm-rev-hotspot" data-area="header">
        <div>
          <h1 className="jzzm-rev__title">
            Q1–Q24 串联复习 <Tag color="blue">中后台订单列表</Tag>
            <KnowledgeTag
              visible={annotate.on}
              ids={["Q1", "Q11", "Q12", "Q13", "Q20"]}
              onPick={pickKnowledge}
            />
          </h1>
          <p className="jzzm-rev__desc">
            路由 <code>/jzzm-review</code>
            。业务可操作；「知识点标注」点角标复习；「教学对照」可复现 key / memo /
            闭包坑。详见同目录 REQUIREMENTS.md。
          </p>
        </div>
        <div className="jzzm-rev-header__actions">
          <span>
            标注 <Switch checked={annotate.on} onChange={annotate.setOn} />
          </span>
          <span>
            教学对照{" "}
            <Switch
              checked={teachOpen.on}
              onChange={(v) => {
                teachOpen.setOn(v);
                if (!v) setTeach(DEFAULT_TEACH);
              }}
            />
          </span>
          <Button size="small" onClick={toggleTheme}>
            主题：{theme === "light" ? "浅色" : "深色"}
          </Button>
          <Button size="small" onClick={() => knowledgeOpen.setTrue()}>
            口述面板
          </Button>
        </div>
      </div>

      {teachOpen.on ? (
        <div className="jzzm-rev-card">
          <div className="jzzm-rev-card__head">
            教学对照开关（默认业务路径请保持关闭）
          </div>
          <Space wrap>
            <span>
              坏 key(index){" "}
              <Switch
                checked={teach.badKey}
                onChange={(badKey) => setTeach((t) => ({ ...t, badKey }))}
              />
            </span>
            <span>
              不稳定 props{" "}
              <Switch
                checked={teach.unstableProps}
                onChange={(unstableProps) =>
                  setTeach((t) => ({ ...t, unstableProps }))
                }
              />
            </span>
            <span>
              stale 翻页{" "}
              <Switch
                checked={teach.stalePaging}
                onChange={(stalePaging) =>
                  setTeach((t) => ({ ...t, stalePaging }))
                }
              />
            </span>
          </Space>
        </div>
      ) : null}

      <div className="jzzm-rev-card jzzm-rev-hotspot" data-area="toolbar">
        <div className="jzzm-rev-card__head">
          <span>工具条</span>
          <KnowledgeTag
            visible={annotate.on}
            ids={["Q6", "Q14", "Q18"]}
            onPick={pickKnowledge}
          />
        </div>
        <Space wrap>
          <Button type="primary" onClick={drawer.setTrue}>
            新建订单
          </Button>
          <Button onClick={() => filterRef.current?.focusKeyword()}>
            聚焦搜索(ref)
          </Button>
          <Button onClick={runBatchDemo}>
            批处理 +2（batchDemo={batchDemo}）
          </Button>
          <Button
            onClick={() => {
              setTick((t) => t + 1);
              message.info(`无关 tick=${tick + 1}，观察 memo 子是否重渲`);
            }}
          >
            无关重渲 tick={tick}
          </Button>
          <Button danger onClick={() => setBoom(true)}>
            触发 Error Boundary
          </Button>
          <Typography.Text type="secondary">
            已选 {stats.selected} · 最新关键字 ref:{" "}
            {latestKeywordRef.current || "（空）"}
          </Typography.Text>
        </Space>
        {lastEvent ? (
          <div className="jzzm-rev-event">最近行点击事件：{lastEvent}</div>
        ) : null}
      </div>

      <div className="jzzm-rev-hotspot" data-area="boundary">
        <KnowledgeTag
          visible={annotate.on}
          ids={["Q8"]}
          onPick={pickKnowledge}
        />
        <OrderErrorBoundary
          key={boundaryKey}
          onReset={() => {
            setBoom(false);
            setBoundaryKey((k) => k + 1);
          }}
        >
          <BoomChild boom={boom} />
        </OrderErrorBoundary>
      </div>

      <FilterBar
        ref={filterRef}
        keyword={keyword}
        status={status}
        debouncedKeyword={debouncedKeyword}
        onKeywordChange={setKeyword}
        onStatusChange={setStatus}
        onReset={onResetFilters}
        annotate={annotate.on}
        onPickKnowledge={pickKnowledge}
      />

      <div className="jzzm-rev-stats jzzm-rev-hotspot" data-area="stats">
        <KnowledgeTag
          visible={annotate.on}
          ids={["Q10", "Q19", "Q24"]}
          onPick={pickKnowledge}
        />
        <StatCard
          title="本页条数"
          value={stats.pageCount}
          showRenderCount
          style={unstableStatStyle}
          onClick={unstableStatClick}
        />
        <StatCard
          title="本页已付/发货"
          value={stats.paid}
          showRenderCount
          style={unstableStatStyle}
        />
        <StatCard
          title="本页金额"
          value={`¥${stats.amount}`}
          showRenderCount
          style={unstableStatStyle}
        />
      </div>

      <Collapse
        size="small"
        style={{ marginBottom: 12 }}
        items={[
          {
            key: "jsx",
            label: (
              <span>
                Q2 JSX 编译示意（StatCard 元素描述）
                <KnowledgeTag
                  visible={annotate.on}
                  ids={["Q2"]}
                  onPick={pickKnowledge}
                />
              </span>
            ),
            children: <pre className="jzzm-rev-jsx">{jsxPreview}</pre>,
          },
        ]}
      />

      <OrderTable
        loading={loading}
        dataSource={dataSource}
        selectedIds={selectedSet}
        pagination={pagination}
        useIndexKey={teach.badKey}
        unstableProps={teach.unstableProps}
        showRenderCount
        onToggleSelect={toggleSelect}
        onRowClick={onRowClick}
        onPageChange={handlePage}
        annotate={annotate.on}
        onPickKnowledge={pickKnowledge}
      />

      <CreateDrawer
        open={drawer.on}
        onClose={drawer.setFalse}
        onSubmit={onCreate}
        annotate={annotate.on}
        onPickKnowledge={pickKnowledge}
      />

      <KnowledgePanel
        open={knowledgeOpen.on}
        activeId={activeKnowledge}
        onClose={knowledgeOpen.setFalse}
        onPick={pickKnowledge}
      />
    </div>
  );
}

const JzzmReviewPage: React.FC = () => (
  <ThemeProvider>
    <ReviewPageInner />
  </ThemeProvider>
);

export default JzzmReviewPage;
