# Q1–Q36 串联复习：中后台案例管理台

## 1. 目标

用一个可运行的**案例管理台**把 `/jzzm` 分题（Q1–Q36）串成一条业务+工程链路：页面可日常操作，同时带「知识点标注」与「教学对照」。

- 路由：`/jzzm-review`
- 数据：本地 mock（可 abort），无真实后端
- 不改动现有 `/jzzm` 与 Q01–Q36 分题文件

## 2. 页面结构

```text
[顶栏] 标题 + 主题(Context) + 标注 + 教学对照
[门禁] demo token（页内，不改全局 RequireAuth）
[工作台 Tab] 白名单菜单；重面板 lazy+Suspense
[筛选] 受控关键词/状态 + debounce
[工具条] 新建 / ref 聚焦 / 批处理 / tick / Boundary / JatButton 删除
[统计] useMemo + memo StatCard
[表格] 稳定 key、行 memo、列配置、loading/空态
[分页] useTablePage + abort
[状态条] Zustand 选中 + RTK-like 拉用户
[折叠] 分层 / 工程 / JSX 示意
[侧栏] KnowledgePanel：Q1–Q36 口述
```

## 3. Q1–Q36 映射

| 题 | 落点 |
|----|------|
| Q1 组件/元素 | FilterBar / CaseTable / CaseRow / CreateDrawer 拆分 |
| Q2 JSX | 可折叠编译示意 |
| Q3 props/state | 父持有筛选；子只读 props + 回调 |
| Q4 受控 | 筛选与新建受控；备注非受控 |
| Q5 key | 默认 id；教学切 index |
| Q6 事件 | 行点击 + nativeEvent |
| Q7 条件渲染 | loading / 空列表安全条件 |
| Q8 函数/类 | CaseErrorBoundary 类 + key 重置 |
| Q9 虚拟 DOM | 面板口述 |
| Q10 重渲染 | 无关 tick vs memo 子 |
| Q11 样式 | CSS 变量 + less token |
| Q12 TS | CaseItem / SearchParams，忌 any |
| Q13 Hooks规则 | Hooks 顶层 |
| Q14 useState | 批处理 + 函数式更新 |
| Q15 effect/layout | 列表 effect；表头 layoutEffect |
| Q16 依赖 | fetch 正确 deps |
| Q17 cleanup | abort / debounce |
| Q18 useRef | focus、最新关键字、冻结搜索 |
| Q19 memo 系 | useMemo 统计、useCallback |
| Q20 Context | ThemeContext + useMemo value |
| Q21 自定义Hook | useDebounce、useTablePage、useToggle |
| Q22 闭包 | 翻页；教学 stale |
| Q23 debounce | keyword 防抖后请求 |
| Q24 React.memo | CaseRow / StatCard |
| Q25 分层 | ArchPanel 目录对照 |
| Q26 懒加载 | HeavyPanel lazy + Suspense |
| Q27 动态路由 | Tab path 白名单 |
| Q28 鉴权 | DemoAuthBar |
| Q29 列表套路 | 筛选分页 abort |
| Q30 useTablePage | 列表统一 hook |
| Q31 状态选型 | 本地 / Zustand / RTK-like 分区 |
| Q32 双 store | Zustand + RTK-like 并列 |
| Q33 antd封装 | JatButton 删除 |
| Q34 交互反馈 | spinning / message / 空态 / 确认 |
| Q35 工程化 | ArchPanel 工程清单 |
| Q36 可维护 | 列配置驱动 + 容器/展示分离 |

## 4. 教学对照（默认 OFF）

- 坏 key / 不稳定 props / stale 翻页（Q5 Q22 Q24）
- 放开白名单 path（Q27）
- 列表不 abort（Q29）
- 选中双写 Zustand + 本地 state（Q31/Q32）

## 5. 验收

- [ ] `/jzzm-review` 可打开，标注可点到 Q1–Q36
- [ ] 防抖请求、翻页不丢条件、abort 无泄漏
- [ ] 门禁 demo、lazy 面板、Zustand、JatButton 可用
- [ ] 教学对照 OFF 正确；ON 可复现 ≥3 坑
