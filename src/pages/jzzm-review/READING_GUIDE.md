# jzzm-review 阅读指南

需求与 Q1–Q24 落点表见同目录 [REQUIREMENTS.md](./REQUIREMENTS.md)。本文只做**源码导读**：先建立地图，再跟一条业务主线，最后开教学开关对照。

---

## 1. 一句话定位

路由 `/jzzm-review`（菜单「Q串联复习」）把 `/jzzm` 的 Q1–Q24 串进一条可操作的**中后台订单列表**。

- 关掉教学开关时：就是普通列表（筛选、分页、新建、主题）
- 打开「知识点标注」：热点角标 `Qn` → 侧栏口述
- 打开「教学对照」：故意复现 key / memo / 闭包坑

数据是本地 mock（可 abort），无真实后端。

---

## 2. 目录地图

```text
jzzm-review/
├── READING_GUIDE.md      ← 本文件
├── REQUIREMENTS.md       ← 需求 + Q→落点（权威对照表）
├── index.tsx             ← 容器：状态 + 编排（第二遍细读）
├── index.less            ← 主题 / 热点样式
├── types.ts              ← Order / SearchParams / TeachMode
├── data/knowledge.ts     ← 侧栏口述文案
├── context/ThemeContext.tsx
├── hooks/useToggle.ts
├── mock/ordersApi.ts     ← seed 列表 + fetchOrders(signal) + createOrder
└── components/
    ├── FilterBar.tsx
    ├── CreateDrawer.tsx
    ├── OrderTable.tsx / OrderRow.tsx
    ├── StatCard.tsx / RenderBadge.tsx
    ├── OrderErrorBoundary.tsx
    └── KnowledgeTag.tsx / KnowledgePanel.tsx
```

| 文件 | 先看什么 | 可暂缓 |
|------|----------|--------|
| `types.ts` | 字段含义 | — |
| `REQUIREMENTS.md` §1–2 | 页面区块 | §3 完整表可第三遍再查 |
| `index.tsx` | 状态分区 + 数据流，不必一次啃完 JSX | 每个 `KnowledgeTag` 的 ids |
| `mock/ordersApi.ts` | `fetchOrders` 如何尊重 `signal` | seed 商品名 |
| `components/*` | 跟主线相关的 Filter / Table / Drawer | RenderBadge 实现细节 |

父组件状态集中是刻意的（Q3 父持有筛选/选中；Q13 Hooks 顶层），不是「没拆干净」。

---

## 3. 推荐阅读顺序（三遍）

### 第一遍：地图（约 10 分钟）

1. 读 [REQUIREMENTS.md](./REQUIREMENTS.md) 第 1–2 节
2. 读 [types.ts](./types.ts)
3. 扫一眼 `components/` 文件名，建立「谁负责 UI」的印象

### 第二遍：主线数据流（边开页面边看）

打开 `/jzzm-review`，按下面链路对照代码：

```mermaid
flowchart LR
  filter[FilterBar_keyword_status]
  debounce[useDebounce_400ms]
  effect[useEffect_fetchData]
  abort[AbortController]
  api[fetchOrders_mock]
  tableHook[useTablePage]
  ui[OrderTable_StatCard]
  filter --> debounce --> effect --> abort --> api
  effect --> tableHook --> ui
```

在 `index.tsx` 里按顺序找：

1. **筛选 state**：`keyword` / `status`（约 L43–44）
2. **防抖**：`debouncedKeyword = useDebounce(keyword, 400)`（约 L60）
3. **请求封装**：`fetchApi` 里 abort 旧请求再 `fetchOrders`（约 L62–68，Q17）
4. **表格 Hook**：`useTablePage` → `loading` / `dataSource` / `pagination` / `fetchData`（约 L70–74）
5. **触发拉取**：`useEffect` 依赖 `[debouncedKeyword, status]`（约 L77–83）
6. **下传 UI**：`FilterBar` → 统计 `StatCard` → `OrderTable` → `CreateDrawer`

新建订单：`CreateDrawer` 提交 → `onCreate` → `createOrder` + 再 `fetchData`（约 L163–175）。

### 第三遍：教学层

1. **标注**：`annotate`（`useToggle`）→ 各处 `KnowledgeTag` → `pickKnowledge` → `KnowledgePanel`；文案在 `data/knowledge.ts`
2. **教学三开关**（`teach`，默认全关）：
   - `badKey` → `OrderTable` 的 `useIndexKey`（Q5 串台）
   - `unstableProps` → 表格行 / StatCard 每次新对象或新函数（Q19/Q24 memo 失效）
   - `stalePaging` → `frozenSearchRef` + `handlePage` 故意用旧搜索翻页（Q22）
3. **演示按钮**（工具条）：
   - 批处理 +2 → `runBatchDemo` 函数式 `setState`（Q14）
   - 无关重渲 tick → 观察 memo 子是否跟着刷（Q10）
   - Error Boundary → `boom` + `boundaryKey` 重置（Q8）
4. **主题**：外层 `ThemeProvider`，内层 `useReviewTheme`（Q20，`value` 已 `useMemo`）

---

## 4. `index.tsx` 分区速查

按职责跳读，不必从上到下一次读完（行号以当前文件为准，大改后可能漂移）。

| 区间（约） | 职责 |
|------------|------|
| L28–32 | `DEFAULT_TEACH` |
| L34–58 | 开关 / 筛选 / 演示 state + refs |
| L60–97 | debounce、abort、`useTablePage`、拉取与 stale 冻结 |
| L99–204 | stats、翻页、选中、创建、批处理、不稳定 props、JSX 预览 |
| L206–245 | 顶栏：标注 / 教学 / 主题 / 口述 |
| L247–280 | 教学对照三开关 |
| L282–320 | 工具条演示按钮 |
| L322–337 | Error Boundary |
| L339–412 | FilterBar、StatCard、JSX Collapse、OrderTable |
| L414–427 | CreateDrawer、KnowledgePanel |
| L432–436 | 入口：`ThemeProvider` 包 `ReviewPageInner` |

阅读心态：这里是**容器组件**，负责编排；具体表单/表格实现在 `components/`。

---

## 5. 组件 ↔ Q 速查

完整映射见 REQUIREMENTS §3。打开文件时可用下表定位「一眼看什么」：

| 文件 | 一眼看什么 | 相关 Q |
|------|------------|--------|
| `FilterBar.tsx` | 受控 keyword/status；`ref.focusKeyword` | Q4 Q18 |
| `CreateDrawer.tsx` | 主体受控；备注 `ref` 非受控对照 | Q4 |
| `OrderTable.tsx` | loading/空列表条件；`useLayoutEffect` 量表头；分页回调 | Q7 Q15 Q22 |
| `OrderRow.tsx` | 稳定 `id` vs index key；行 memo | Q5 Q24 |
| `StatCard.tsx` | `React.memo` + 渲染次数角标 | Q19 Q24 |
| `RenderBadge.tsx` | 渲染计数展示 | Q10 |
| `OrderErrorBoundary.tsx` | 类组件边界；父用 `key` 重置 | Q8 |
| `KnowledgeTag.tsx` | 角标点击打开口述 | 导航 |
| `KnowledgePanel.tsx` | 侧栏读 `KNOWLEDGE` | 口述 |
| `ThemeContext.tsx` | Context + `useMemo` value | Q20 |
| `hooks/useToggle.ts` | 布尔开关自定义 Hook | Q21 |
| `mock/ordersApi.ts` | `signal` abort；内存 DB | Q17 |
| `@/hooks/useDebounce` | 关键字防抖 | Q23 |
| `@/hooks/useTablePage` | 分页与请求封装 | Q21 Q22 |

---

## 6. 三条必动手操作

边点边对照上面分区，比纯读代码快：

1. **快速连敲搜索框**  
   看请求是否被 abort、是否等防抖后再拉（Q17 / Q23）。`FilterBar` 会显示 debounced 值。

2. **开「教学对照」，三个开关各试一次**  
   - 坏 key：改行备注再排序/筛选，观察串台  
   - 不稳定 props：点「无关重渲」，看 StatCard / 行渲染次数  
   - stale 翻页：改关键字后立刻翻页，看是否仍用冻结条件  

3. **开「标注」，点任意 `Qn` 角标**  
   对照侧栏口述与 `data/knowledge.ts`；需要深挖时再回 `/jzzm` 对应 `sections/Qxx`。

---

## 7. 与相邻页面的关系

| 路由 | 角色 |
|------|------|
| `/jzzm` | 单题深挖（`sections/Q01`…） |
| `/jzzm-practice` | 填空练习；提示写完再回本页对照 |
| `/jzzm-review` | **串联总览**，不替代分题页 |

建议路径：分题理解 → practice 动手 → 本页串成业务链路复习。

---

## 8. 读完自检

- [ ] 能说出 keyword 从输入到表格刷新经过哪几步  
- [ ] 知道为什么父组件堆了很多 state（Q3 / Q13）  
- [ ] 能指出三个教学开关分别污染了哪段 props / 翻页逻辑  
- [ ] 需要某题细节时，知道去 `REQUIREMENTS.md` §3 或 `/jzzm/sections/Qxx`
