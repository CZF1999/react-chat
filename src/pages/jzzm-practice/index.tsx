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

/**
 * Q1–Q24 串联练习（填空版）
 * 全局搜索 `FILL:` 定位所有空位；对照 /jzzm 单题，写完再看 /jzzm-review。
 */
const DEFAULT_TEACH: TeachMode = {
  badKey: false,
  unstableProps: false,
  stalePaging: false,
};

function PracticePageInner() {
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

  const frozenSearchRef = useRef<SearchParams>({ keyword: "", status: "" });

  /**
   * FILL:Q23 — const debouncedKeyword = useDebounce(keyword, 400)
   * 当前先直通 keyword，页面可挂载；请换成防抖。
   */
  const debouncedKeyword = keyword;
  void useDebounce;

  /**
   * FILL:Q17 — fetchApi：abort 旧请求 → new AbortController → fetchOrders(params, signal)
   */
  const fetchApi = useCallback(async (params: SearchParams) => {
    throw new Error("FILL Q17: fetchApi + AbortController");
    void abortRef;
    void fetchOrders;
    void params;
    return { list: [] as Order[], total: 0 };
  }, []);

  const { loading, dataSource, pagination, fetchData, handleTableChange } =
    useTablePage<Order, SearchParams>({
      fetchApi,
      defaultPageSize: 10,
    });

  /**
   * FILL:Q16 — deps 变化时 fetchData({ keyword: debouncedKeyword, status })
   * 依赖数组应包含 debouncedKeyword、status
   */
  useEffect(() => {
    // throw new Error("FILL Q16: effect 触发 fetchData");
  }, []);

  /**
   * FILL:Q17 — 卸载时 abortRef.current?.abort()
   */
  useEffect(() => {
    return () => {
      // throw new Error("FILL Q17: unmount cleanup abort");
    };
  }, []);

  /**
   * FILL:Q22 — teach.stalePaging 打开时，把当前 debouncedKeyword/status 写入 frozenSearchRef
   */
  useEffect(() => {
    // if (teach.stalePaging) { frozenSearchRef.current = { ... } }
    void teach.stalePaging;
    void debouncedKeyword;
    void status;
    void frozenSearchRef;
  }, [teach.stalePaging]);

  /**
   * FILL:Q19 — 遍历 dataSource 汇总 pageCount / paid / amount；selected 用 selectedIds.length
   * 当前返回占位 0；请换成真实计算。
   */
  const stats = useMemo(() => {
    void dataSource;
    return {
      pageCount: 0,
      paid: 0,
      amount: "0.00",
      selected: selectedIds.length,
    };
  }, [dataSource, selectedIds.length]);

  const handlePage = useCallback(
    (next: TablePaginationConfig) => {
      if (!teach.stalePaging) {
        handleTableChange(next);
        return;
      }
      /**
       * FILL:Q22 — 教学：用 frozenSearchRef 条件 fetchData，再 handleTableChange 翻页
       */
      throw new Error("FILL Q22: stale 翻页分支");
      void next;
      void fetchData;
      void message;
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

  /**
   * FILL:Q14 — 函数式更新 selectedIds：已有则删，无则加
   */
  const toggleSelect = useCallback((_id: string) => {
    throw new Error("FILL Q14: toggleSelect 函数式 setSelectedIds");
  }, []);

  const onRowClick = useCallback((order: Order, e: React.MouseEvent) => {
    /* Q6：可读 e.nativeEvent — 已给，可改文案 */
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

  /**
   * FILL:Q14 — 连续两次函数式 setBatchDemo(v => v+1)，观察批处理
   */
  const runBatchDemo = () => {
    throw new Error("FILL Q14: runBatchDemo 批处理 +2");
    void setBatchDemo;
    void setTick;
  };

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  /**
   * FILL:Q24 — teach.unstableProps 为 true 时给 StatCard 每次新 style / 新 onClick；否则 undefined
   */
  const unstableStatStyle: React.CSSProperties | undefined = undefined;
  const unstableStatClick: (() => void) | undefined = undefined;
  void teach.unstableProps;
  void message;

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
            Q1–Q24 串联练习 <Tag color="orange">填空</Tag>
            <KnowledgeTag
              visible={annotate.on}
              ids={["Q1", "Q11", "Q12", "Q13", "Q20"]}
              onPick={pickKnowledge}
            />
          </h1>
          <p className="jzzm-rev__desc">
            路由 <code>/jzzm-practice</code>。全局搜索 <code>FILL:</code>{" "}
            补全关键逻辑。分题 <code>/jzzm</code>；参考答案{" "}
            <code>/jzzm-review</code>。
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

const JzzmPracticePage: React.FC = () => (
  <ThemeProvider>
    <PracticePageInner />
  </ThemeProvider>
);

export default JzzmPracticePage;
