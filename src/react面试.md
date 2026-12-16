# React 面试口述提纲（中级一面）

hook 的作用：简化状态管理和副作用，逻辑拆分与复用（把有状态逻辑从组件里抽成可复用函数）

## 1. 生命周期与 useEffect

- 挂载：组件首次创建并插入 DOM
- 更新：props / state 变化，或父组件重渲染导致子组件重渲染
- 卸载：组件从 DOM 移除

useEffect 与依赖：

- `useEffect(() => {})`：无依赖数组 → 每次 commit 后都执行（含首次挂载，不只是 update）
- `useEffect(() => {}, [])`：仅挂载后执行一次（开发态 Strict Mode 可能双调用，属预期）
- `useEffect(() => {}, [count])`：挂载后执行，且 count 变化后再执行
- `useEffect(() => { return () => {} }, [count])`：cleanup 在下次 effect 执行前，以及组件卸载时执行

## 2. 组件通信

- 父 → 子：props
- 子 → 父：回调函数
- 父调用子方法：ref + `useImperativeHandle` 暴露有限 API
- 跨层：Context
- 全局/复杂共享：Redux / Zustand 等

## 3. state 与 props

- state：组件内部可变数据，变更触发重渲染
- props：外部传入，子组件应视为只读
- 单向数据流；需要共享时向上提升 state（lifting state up）

## 4. 常用 API（注意：Hook / HOC，不是「组件」）

内置 Hooks（常考）：`useState`, `useEffect`, `useContext`, `useReducer`, `useCallback`, `useMemo`, `useRef`, `useImperativeHandle`, `useLayoutEffect`, `useDebugValue`

React 18+ 常点名：`useTransition`, `useDeferredValue`, `useId`, `useSyncExternalStore`

- `React.memo`：HOC，默认浅比较 props，未变则跳过重渲染（可用自定义比较函数）
- `React.lazy` + `React.Suspense`：懒加载组件及其 fallback 容器
- `useCallback`：缓存函数引用，减少因「新函数」导致的子组件无效更新
- `useMemo`：缓存计算结果，避免重复昂贵计算

## 5. useEffect vs useLayoutEffect

- 都在 DOM 更新之后；差别在浏览器 paint 时机：
  - `useLayoutEffect`：paint **前**同步执行（量 DOM、改样式防闪烁）
  - `useEffect`：paint **后**异步执行（数据请求、订阅、日志等）

## 6. 受控与非受控

- 受控：表单值由 React state 驱动（`value` + `onChange`）
- 非受控：值由 DOM 自己管，通常用 ref 读取（`ref={inputRef}`）

## 7. 错误捕获（Error Boundary）

- 用**类组件** Error Boundary：`static getDerivedStateFromError` 更新 fallback UI；`componentDidCatch` 打日志/上报
- 捕不到：事件处理器、异步代码（setTimeout/Promise）、SSR、边界自身抛错
- 函数组件本身不能当 Boundary（可用 `react-error-boundary` 等封装）

---

## Fiber（口述版 —— 优先背这段）

“Fiber 是 React 16 重写的调和引擎，核心目的是让渲染可中断、可恢复，避免以前递归同步调和长时间占主线程导致卡顿。”

两阶段：

- **Render**：内存里 Diff，生成新 Fiber 树并**标记**副作用（增删改），可被时间切片打断
- **Commit**：把标记好的副作用同步应用到真实 DOM（及跑 layout effect 等），不可中断，保证 UI 一致

可中断：把树变成 `child` / `sibling` / `return` 连接的单链表，用**循环**做深度优先遍历；每做完一个工作单元检查是否还有剩余时间，没有就让出主线程。

优先级：基于 Fiber 的 Lane 调度；高优（如输入）可打断低优渲染。`useTransition` / `useDeferredValue` 把不紧急更新标成低优，先保交互再慢慢渲染。

虚拟 DOM：真实 DOM 的 JS 对象抽象；协调实际落在 Fiber 树上，经 Diff 后批量提交到真实 DOM。

---

## Fiber / Diff（细节版）

### 设计目标

- 可中断的异步渲染：把同步递归调和拆成可暂停/恢复的工作单元
- 优先级调度：高优可打断低优
- 并发特性的基础

### Fiber 节点（概念）

每个组件对应一个 Fiber，大致含：`tag`（类型）、hooks/状态与 effect 链表、调度信息（现行是 Lane；旧模型曾用 expirationTime）、`child` / `sibling` / `return` 指针。

### Diff 三原则

1. 只比同级；跨层级移动直接销毁重建
2. 类型不同（如 div → span）：卸载旧子树，挂载新子树
3. 用 `key` 标识子节点，尽量复用

例：`[A,B,C]` → `[B,A,D,C]`

### 子节点两轮遍历

1. 第一轮：按序同步比较，处理未发生移动的更新
2. 第二轮：处理剩余节点
   - 只剩新节点 → 挂载
   - 只剩旧节点 → 卸载
   - 新旧都有 → 进入移动逻辑

### 移动逻辑（`lastPlacedIndex`）

把剩余旧节点放入 `Map<key, fiber>`，再遍历剩余新节点：

1. 用 key 在 Map 查找：可复用则复用，否则新建
2. 复用时比较旧索引与 `lastPlacedIndex`（最后一个「相对顺序正确」的旧索引，初值 0）
   - `oldIndex >= lastPlacedIndex`：相对顺序正确，原地复用，并更新 `lastPlacedIndex = oldIndex`
   - `oldIndex < lastPlacedIndex`：相对顺序错了，需要向右移动，标记插入（placeChild）
3. 遍历结束，Map 里剩下的旧节点全部标记删除

---

## 面试常追问（提纲级）

1. **Hooks 规则**：只在 React 函数顶层调用；不在条件/循环里调用（保证 hooks 链表顺序稳定）
2. **key**：帮助同级复用；不要用不稳定 index（列表会增删重排时易错位、丢状态）
3. **批量更新**：React 18 多数事件/异步里自动 batch；需要立即读最新值用函数式 `setState(prev => …)`
4. **memo 边界**：props 引用常变（内联对象/函数）时 memo 无效；先稳定引用（`useCallback`/`useMemo`）再谈 memo；不是默认全包
5. **并发 API**：`useTransition` 标低优更新；`useDeferredValue` 延迟派生值；配合 Suspense 改善大列表/筛选卡顿
6. **重渲染触发**：自身 state、父重渲染传新 props、消费的 Context 变；优化前先确认是否真需要少渲染
