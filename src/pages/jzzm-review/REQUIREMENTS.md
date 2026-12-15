# Q1–Q24 串联复习：中后台商品订单列表

## 1. 目标

用一个可运行的**商品订单列表**把 `/jzzm` 分题页（Q1–Q24）串成一条业务链路：页面可日常操作，同时带「知识点标注」与「教学对照」开关，方便对照复习。

- 路由：`/jzzm-review`
- 数据：本地 mock（可 abort），无真实后端
- 不改动现有 `/jzzm` 与 Q01–Q24 分题文件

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

## 3. Q1–Q24 映射

| 题 | 落点 |
|----|------|
| Q1 组件/元素 | FilterBar / OrderTable / OrderRow / CreateDrawer 拆分；面板说明蓝图 vs 元素 |
| Q2 JSX | 全页 JSX；可折叠「编译后 type/props」示意 |
| Q3 props/state | 父持有筛选/选中；子只读 props + 回调；不可变更新 |
| Q4 受控 | 筛选与新建默认受控；备注字段非受控对照 |
| Q5 key | 默认 `rowKey=id`；教学开关切 index + 本地备注串台 |
| Q6 事件 | 行/按钮合成事件；面板标注 nativeEvent |
| Q7 条件渲染 | loading / 空列表用安全条件，禁止 `total &&` 坑 |
| Q8 函数/类 | 业务函数组件；OrderErrorBoundary 类 + key 重置 |
| Q9 虚拟DOM | 面板口述：声明式 + diff，不宣称一定更快 |
| Q10 重渲染 | 无关 state 变更时对比默认子 vs memo 子渲染次数 |
| Q11 样式 | CSS 变量 + Antd + less token |
| Q12 TS | Order / SearchParams / 事件类型，忌 any |
| Q13 Hooks规则 | Hooks 顶层；条件只挡 UI |
| Q14 useState | 批处理演示按钮 + 选中数函数式更新 |
| Q15 effect/layout | 列表请求 useEffect；表头高度 useLayoutEffect |
| Q16 依赖 | fetch 正确 deps；教学开关可造漏依赖 |
| Q17 cleanup | abort / debounce timer 清理 |
| Q18 useRef | searchParamsRef、搜索 focus、最新值盒子 |
| Q19 memo 系 | useMemo 统计、useCallback 行回调、配合 memo |
| Q20 Context | ThemeContext；value 用 useMemo 稳定 |
| Q21 自定义Hook | useDebounce、useTablePage、useToggle |
| Q22 闭包 | 翻页读 ref；教学开关对比错误闭包翻页 |
| Q23 debounce | keyword → useDebounce(400) → fetchData |
| Q24 React.memo | OrderRow / StatCard；教学开关注入不稳定 props |

## 4. 教学交互

- **知识点标注 ON**：热点角标 `Qn`，点击打开口述要点
- **教学对照 ON**：index key / 不稳定 props / stale 翻页；默认 OFF
- **口述清单**：搜 → 翻页 → 新建 → 主题 → 错误边界，过一遍 Q

## 5. 验收

- [ ] `/jzzm-review` 可打开，侧栏可进
- [ ] 搜索防抖后请求；翻页不丢搜索条件
- [ ] 快速改关键字无泄漏（cleanup/abort）
- [ ] 标注模式可点到 Q1–Q24
- [ ] 教学对照 OFF 行为正确；ON 可复现 ≥3 个坑
- [ ] TS / 样式与中后台 + jzzm token 一致
