# Q1–Q24 串联练习：中后台商品订单列表（填空脚手架）

## 怎么练

1. 打开路由 `/jzzm-practice`（侧栏「Q串联练习」）。
2. 在 `src/pages/jzzm-practice` 下**全局搜索 `FILL:`**，按注释补全。
3. 未补的交互常会 `throw new Error("FILL Qn...")`，按报错定位。
4. 卡住时对照分题页 `/jzzm`；全部写完再对照参考实现 `/jzzm-review`。
5. **不要边抄边写**参考页；先自己补空。

## 1. 目标

自己补全关键逻辑后，得到可运行的**商品订单列表**，把 Q1–Q24 串成一条业务链路。

- 练习路由：`/jzzm-practice`
- 参考实现：`/jzzm-review`
- 分题页：`/jzzm`
- 数据：本地 mock（可 abort）
- 样式：同目录 `index.less` 的 `.jzzm-rev*`（已给全）

## 2. 页面结构

```text
[顶栏] 标题 + 主题切换(Context) + 知识点标注 + 教学对照 + 错误边界演示
[筛选栏] 受控关键词 / 状态 / 重置；关键词 useDebounce
[工具条] 新建抽屉 / 选中计数(函数式 setState) / 聚焦搜索(ref)
[统计] useMemo 汇总；StatCard React.memo
[表格] 稳定 key=id；行 memo；渲染次数角标
[分页] useTablePage + searchParamsRef
[侧栏] KnowledgePanel：Qn 口述要点
```

## 3. FILL 空位索引（搜 `FILL:`）

| 标记 | 文件 | 要补什么 |
|------|------|----------|
| Q14/Q21 | `hooks/useToggle.ts` | toggle / setTrue / setFalse |
| Q20 | `context/ThemeContext.tsx` | useMemo 稳定 value |
| Q17 | `mock/ordersApi.ts` | 过滤分页 + AbortSignal |
| Q10/Q18 | `components/RenderBadge.tsx` | useRenderCount + useRef |
| Q24 | `components/StatCard.tsx` / `OrderRow.tsx` | React.memo 包裹 |
| Q8 | `components/OrderErrorBoundary.tsx` | 边界三件套 + 重置 |
| Q4/Q18 | `components/FilterBar.tsx` | 受控 Input + focusKeyword |
| Q3/Q4 | `components/CreateDrawer.tsx` | patch 不可变 + ref 备注 |
| Q5 | `components/OrderRow.tsx` / `OrderTable.tsx` | 本地备注 state；key 三元 |
| Q7/Q15 | `components/OrderTable.tsx` | 空态；useLayoutEffect 测高 |
| — | `components/KnowledgePanel.tsx` | 按 activeId 查找口述 |
| Q16/Q17/Q23 | `index.tsx` | debounce、fetchApi abort、effect deps、卸载 cleanup |
| Q14 | `index.tsx` | toggleSelect、runBatchDemo |
| Q19/Q22/Q24 | `index.tsx` | stats useMemo、stale 翻页、不稳定 props |

可复用：`src/hooks/useDebounce.ts`、`src/hooks/useTablePage.ts`。

## 4. Q1–Q24 映射

| 题 | 落点 |
|----|------|
| Q1 组件/元素 | 组件拆分；标注蓝图 vs 元素 |
| Q2 JSX | Collapse 编译示意 |
| Q3 props/state | 父 state + 子 props；CreateDrawer patch |
| Q4 受控/非受控 | FilterBar；CreateDrawer 备注 ref |
| Q5 key | OrderTable key；行内本地备注 |
| Q6 事件 | onRowClick + nativeEvent |
| Q7 条件渲染 | 空态 / 分页条件 |
| Q8 函数/类 | OrderErrorBoundary |
| Q9 虚拟DOM | 口述面板 |
| Q10 重渲染 | useRenderCount；无关 tick |
| Q11 样式 | index.less token |
| Q12 TS | types.ts |
| Q13 Hooks规则 | Hooks 顶层（已搭好结构） |
| Q14 useState | 函数式更新 / 批处理 |
| Q15 effect/layout | 列表 effect；表头 layoutEffect |
| Q16 依赖 | fetch effect deps |
| Q17 cleanup | abort / debounce |
| Q18 useRef | focus、latestKeywordRef、searchParamsRef |
| Q19 memo 系 | stats useMemo；回调稳定 |
| Q20 Context | ThemeContext |
| Q21 自定义Hook | useToggle；复用 useDebounce/useTablePage |
| Q22 闭包 | frozenSearchRef stale 翻页 |
| Q23 debounce | useDebounce(keyword, 400) |
| Q24 React.memo | StatCard / OrderRow；不稳定 props |

## 5. 教学交互

- **知识点标注 ON**：角标 `Qn` → 口述面板
- **教学对照 ON**：index key / 不稳定 props / stale 翻页；默认 OFF
- **口述清单**：搜 → 翻页 → 新建 → 主题 → 错误边界

## 6. 验收

- [ ] 全部 `FILL:` 补完后无 `FILL Qn` 抛错
- [ ] 搜索防抖后请求；翻页不丢条件
- [ ] 快速改关键字无泄漏
- [ ] 标注可点到 Q1–Q24
- [ ] 教学对照 OFF 正确；ON 可复现 ≥3 个坑
- [ ] 行为可与 `/jzzm-review` 对照
