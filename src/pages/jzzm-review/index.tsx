import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Button,
  Space,
  Switch,
  Tag,
  Typography,
  message,
} from "antd";
import type { TablePaginationConfig } from "antd/es/table";
import { useDebounce } from "@/hooks/useDebounce";
import { useTablePage } from "@/hooks/useTablePage";
import JatButton from "@/components/jatButton";
import { ThemeProvider, useReviewTheme } from "./context/ThemeContext";
import { useToggle } from "./hooks/useToggle";
import {
  createCase,
  deleteCases,
  fetchCases,
} from "./mock/casesApi";
import type { CaseItem, CaseStatus, SearchParams, TeachMode } from "./types";
import { FilterBar, type FilterBarHandle } from "./components/FilterBar";
import { CreateDrawer } from "./components/CreateDrawer";
import { CaseTable } from "./components/CaseTable";
import { StatCard } from "./components/StatCard";
import { KnowledgePanel } from "./components/KnowledgePanel";
import { KnowledgeTag } from "./components/KnowledgeTag";
import {
  BoomChild,
  OrderErrorBoundary,
} from "./components/OrderErrorBoundary";
import { DemoAuthBar, DEMO_TOKEN_KEY } from "./components/DemoAuthBar";
import { WorkbenchTabs } from "./components/WorkbenchTabs";
import { ArchPanel } from "./components/ArchPanel";
import { useWorkbenchStore } from "./store/useWorkbenchStore";
import { useDemoUserStore } from "./store/useDemoUserStore";
import "./index.less";

const DEFAULT_TEACH: TeachMode = {
  badKey: false,
  unstableProps: false,
  stalePaging: false,
  allowAnyPath: false,
  noAbort: false,
  dualWriteSelect: false,
};

function ReviewPageInner() {
  const { theme, toggleTheme } = useReviewTheme();
  const annotate = useToggle(true);
  const teachOpen = useToggle(false);
  const drawer = useToggle(false);
  const knowledgeOpen = useToggle(false);

  const [activeKnowledge, setActiveKnowledge] = useState<string | null>("Q30");
  const [teach, setTeach] = useState<TeachMode>(DEFAULT_TEACH);
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState<CaseStatus | "">("");
  const [localSelectedIds, setLocalSelectedIds] = useState<string[]>([]);
  const [tick, setTick] = useState(0);
  const [batchDemo, setBatchDemo] = useState(0);
  const [boom, setBoom] = useState(false);
  const [boundaryKey, setBoundaryKey] = useState(0);
  const [lastEvent, setLastEvent] = useState("");
  const [gateOk, setGateOk] = useState(
    () => !!localStorage.getItem(DEMO_TOKEN_KEY),
  );
  const [tab, setTab] = useState("list");
  const [deleting, setDeleting] = useState(false);

  const filterRef = useRef<FilterBarHandle>(null);
  const abortRef = useRef<AbortController | null>(null);
  const latestKeywordRef = useRef(keyword);
  latestKeywordRef.current = keyword;
  const frozenSearchRef = useRef<SearchParams>({ keyword: "", status: "" });
  const teachRef = useRef(teach);
  teachRef.current = teach;

  const debouncedKeyword = useDebounce(keyword, 400);

  const selectedIds = useWorkbenchStore((s) => s.selectedIds);
  const dense = useWorkbenchStore((s) => s.dense);
  const toggleSelectStore = useWorkbenchStore((s) => s.toggleSelect);
  const clearSelected = useWorkbenchStore((s) => s.clearSelected);
  const toggleDense = useWorkbenchStore((s) => s.toggleDense);
  const setSelectedIds = useWorkbenchStore((s) => s.setSelectedIds);

  const { userName, loading: userLoading, fetchUser } = useDemoUserStore();

  const fetchApi = useCallback(async (params: SearchParams) => {
    if (!teachRef.current.noAbort) {
      abortRef.current?.abort();
    }
    const ac = new AbortController();
    abortRef.current = ac;
    return fetchCases(params, ac.signal);
  }, []);

  const { loading, dataSource, pagination, fetchData, handleTableChange } =
    useTablePage<CaseItem, SearchParams>({
      fetchApi,
      defaultPageSize: 10,
    });

  useEffect(() => {
    if (!gateOk) return;
    fetchData({
      keyword: debouncedKeyword,
      status,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedKeyword, status, gateOk]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (teach.stalePaging) {
      frozenSearchRef.current = { keyword: debouncedKeyword, status };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teach.stalePaging]);

  const displaySelected = teach.dualWriteSelect
    ? localSelectedIds
    : selectedIds;

  const stats = useMemo(() => {
    let published = 0;
    let amount = 0;
    for (const row of dataSource) {
      amount += row.amount;
      if (row.status === "published") published += 1;
    }
    return {
      pageCount: dataSource.length,
      published,
      amount: amount.toFixed(2),
      selected: displaySelected.length,
    };
  }, [dataSource, displaySelected.length]);

  const handlePage = useCallback(
    (next: TablePaginationConfig) => {
      if (!teach.stalePaging) {
        handleTableChange(next);
        return;
      }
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

  const toggleSelect = useCallback(
    (id: string) => {
      toggleSelectStore(id);
      if (teachRef.current.dualWriteSelect) {
        setLocalSelectedIds((prev) =>
          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
        );
      }
    },
    [toggleSelectStore],
  );

  const onRowClick = useCallback((item: CaseItem, e: React.MouseEvent) => {
    const native = e.nativeEvent;
    setLastEvent(
      `type=${e.type}; nativeEvent=${native.constructor.name}; case=${item.id}`,
    );
  }, []);

  const onResetFilters = () => {
    setKeyword("");
    setStatus("");
    clearSelected();
    setLocalSelectedIds([]);
  };

  const onCreate = (payload: {
    title: string;
    owner: string;
    amount: number;
    status: CaseStatus;
    remark?: string;
  }) => {
    createCase(payload);
    fetchData({
      keyword: debouncedKeyword,
      status,
    });
    message.success("已新建案例");
  };

  const runBatchDemo = () => {
    setBatchDemo((v) => v + 1);
    setBatchDemo((v) => v + 1);
    setTick((t) => t + 1);
  };

  const onDeleteSelected = async () => {
    if (displaySelected.length === 0) {
      message.warning("请先勾选案例");
      return;
    }
    setDeleting(true);
    await new Promise((r) => setTimeout(r, 400));
    const n = deleteCases(displaySelected);
    clearSelected();
    setLocalSelectedIds([]);
    setDeleting(false);
    message.success(`已删除 ${n} 条`);
    fetchData({ keyword: debouncedKeyword, status });
  };

  const selectedSet = useMemo(
    () => new Set(displaySelected),
    [displaySelected],
  );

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

  const listSlot = (
    <>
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
          title="本页已发布"
          value={stats.published}
          showRenderCount
          style={unstableStatStyle}
        />
        <StatCard
          title="本页估算"
          value={`¥${stats.amount}`}
          showRenderCount
          style={unstableStatStyle}
        />
      </div>

      <CaseTable
        loading={loading}
        dataSource={dataSource}
        selectedIds={selectedSet}
        pagination={pagination}
        useIndexKey={teach.badKey}
        unstableProps={teach.unstableProps}
        dense={dense}
        showRenderCount
        onToggleSelect={toggleSelect}
        onRowClick={onRowClick}
        onPageChange={handlePage}
        annotate={annotate.on}
        onPickKnowledge={pickKnowledge}
      />
    </>
  );

  return (
    <div className={`jzzm-rev ${theme === "dark" ? "jzzm-rev--dark" : ""}`}>
      <div className="jzzm-rev-header jzzm-rev-hotspot" data-area="header">
        <div>
          <h1 className="jzzm-rev__title">
            Q1–Q36 串联复习 <Tag color="blue">案例管理台</Tag>
            <KnowledgeTag
              visible={annotate.on}
              ids={["Q1", "Q11", "Q12", "Q13", "Q20"]}
              onPick={pickKnowledge}
            />
          </h1>
          <p className="jzzm-rev__desc">
            路由 <code>/jzzm-review</code>
            。业务可操作；「知识点标注」点角标复习；「教学对照」可复现 key /
            memo / 闭包 / 白名单 / abort / 双写坑。详见 REQUIREMENTS.md。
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
                if (!v) {
                  setTeach(DEFAULT_TEACH);
                  setLocalSelectedIds([]);
                }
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
              坏 key{" "}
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
            <span>
              放开白名单{" "}
              <Switch
                checked={teach.allowAnyPath}
                onChange={(allowAnyPath) =>
                  setTeach((t) => ({ ...t, allowAnyPath }))
                }
              />
            </span>
            <span>
              不 abort{" "}
              <Switch
                checked={teach.noAbort}
                onChange={(noAbort) => setTeach((t) => ({ ...t, noAbort }))}
              />
            </span>
            <span>
              选中双写{" "}
              <Switch
                checked={teach.dualWriteSelect}
                onChange={(dualWriteSelect) => {
                  setTeach((t) => ({ ...t, dualWriteSelect }));
                  if (dualWriteSelect) {
                    setLocalSelectedIds([...selectedIds]);
                  }
                }}
              />
            </span>
          </Space>
        </div>
      ) : null}

      <DemoAuthBar
        annotate={annotate.on}
        onPickKnowledge={pickKnowledge}
        onGateChange={setGateOk}
      />

      {!gateOk ? (
        <div className="jzzm-rev-card jzzm-rev-gate">
          <Typography.Title level={5}>页内门禁未放行</Typography.Title>
          <Typography.Paragraph type="secondary">
            请先在上方「模拟进入」写入 demo token（Q28）。不踢整站登录，仅遮罩本页业务区。
          </Typography.Paragraph>
        </div>
      ) : (
        <>
          <div className="jzzm-rev-card jzzm-rev-hotspot" data-area="toolbar">
            <div className="jzzm-rev-card__head">
              <span>工具条</span>
              <KnowledgeTag
                visible={annotate.on}
                ids={["Q6", "Q14", "Q18", "Q33", "Q34"]}
                onPick={pickKnowledge}
              />
            </div>
            <Space wrap>
              <Button type="primary" onClick={drawer.setTrue}>
                新建案例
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
              <JatButton
                danger
                isDelete
                loading={deleting}
                onClick={onDeleteSelected}
              >
                删除已选（JatButton）
              </JatButton>
              <Button danger onClick={() => setBoom(true)}>
                触发 Error Boundary
              </Button>
              <Typography.Text type="secondary">
                已选 {stats.selected} · ref关键字:{" "}
                {latestKeywordRef.current || "（空）"}
                {teach.dualWriteSelect
                  ? ` · 本地双写 ${localSelectedIds.length}`
                  : ""}
              </Typography.Text>
            </Space>
            {lastEvent ? (
              <div className="jzzm-rev-event">最近行点击：{lastEvent}</div>
            ) : null}
          </div>

          <div
            className="jzzm-rev-card jzzm-rev-hotspot"
            data-area="store"
          >
            <div className="jzzm-rev-card__head">
              <span>状态选型演示</span>
              <KnowledgeTag
                visible={annotate.on}
                ids={["Q31", "Q32"]}
                onPick={pickKnowledge}
              />
            </div>
            <Space wrap>
              <Tag color="blue">Zustand 已选 {selectedIds.length}</Tag>
              <Button size="small" onClick={toggleDense}>
                表格密度：{dense ? "紧凑" : "默认"}
              </Button>
              <Button size="small" onClick={() => setSelectedIds([])}>
                清空 Zustand 选中
              </Button>
              <Button size="small" loading={userLoading} onClick={fetchUser}>
                RTK-like 拉用户
              </Button>
              <Typography.Text type="secondary">
                user={userName}
              </Typography.Text>
            </Space>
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

          <WorkbenchTabs
            active={tab}
            onChange={setTab}
            allowAnyPath={teach.allowAnyPath}
            annotate={annotate.on}
            onPickKnowledge={pickKnowledge}
            listSlot={listSlot}
          />

          {teach.allowAnyPath ? (
            <div className="jzzm-rev-card">
              <Space>
                <Typography.Text type="secondary">
                  教学：输入未登记 path 后点切换
                </Typography.Text>
                <Button size="small" onClick={() => setTab("evil-path")}>
                  切到 evil-path
                </Button>
              </Space>
            </div>
          ) : null}

          <ArchPanel
            annotate={annotate.on}
            onPickKnowledge={pickKnowledge}
            jsxPreview={jsxPreview}
          />
        </>
      )}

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
