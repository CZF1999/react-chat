# React 面试题清单（对齐 JD + react-web-case）

> 面向岗位：**前端开发工程师（React · 管理后台）**  
> 对齐仓库：`react-web-case`（React 18 + TS + Vite + Ant Design + Router 7 + Zustand + Redux Toolkit）  
> 使用方式：先背 **简答要点**，再对着 **本项目文件** 练 1 分钟 / 3 分钟口述。  
> 代码锚点：仓库内全局搜索 `@interview Qxx`（或 `@interview`）可跳到对应实现。

---

## 0. 面试怎么用这份题

1. **基础偏弱**：优先吃透 **L1–L2（必会）**，再练 **L3 项目故事**。
2. 每个项目相关题准备两版：
   - **1 分钟**：做了什么 → 为什么 → 结果
   - **3 分钟**：问题背景 → 方案取舍 → 关键代码点 → 坑与优化
3. 本 JD 额外会盯：**工程化、组件复用、交互反馈、AI 协作（Cursor / MCP）**。
4. 题目标记含义：
   - **必会**：一面高频，答不上很伤
   - **加分**：二面常追问
   - **深挖**：压轴 / 架构向
5. **代码对照**：关键实现旁有 `/** @interview Qxx | … */` 注释；搜题号即可定位。

文档统一格式：**题目 → 考察点 → 简答要点 → 本项目对照**。

---

## L1 基础（必会为主）

### Q1. React 组件和 React 元素有什么区别？【必会】

- **考察点**：基础概念，是否真正理解 JSX。
- **简答要点**：
  - 组件：函数/类，描述 UI「怎么画」。
  - 元素：`React.createElement` / JSX 编译结果，是描述「画什么」的普通对象。
  - `<MyComp />` 本质是创建元素，类型指向组件函数。
- **本项目对照**：搜 `@interview Q1` → `src/pages/Layout/Layout.tsx`（函数组件示例）。

### Q2. JSX 是什么？最终会变成什么？【必会】

- **考察点**：编译链路。
- **简答要点**：
  - JSX 是语法糖，不是浏览器原生语法。
  - 经 Babel / Vite 插件转成 `jsx()` / `createElement` 调用。
  - 返回的是虚拟 DOM 描述，不是真实 DOM。
- **本项目对照**：搜 `@interview Q2` → `vite.config.ts`（`@vitejs/plugin-react`）。

### Q3. props 和 state 有什么区别？【必会】

- **考察点**：数据归属。
- **简答要点**：
  - props：父传子，只读（子不应直接改）。
  - state：组件自己的可变数据，`setState` 触发重渲染。
  - 能用 props 推导的不要再存一份 state（避免双源）。
- **本项目对照**：搜 `@interview Q3` → `ChatMessageItem.tsx`（props）+ `useChatStore.ts`（state）。

### Q4. 什么是受控组件、非受控组件？什么时候用非受控？【必会】

- **考察点**：表单基础（中后台天天写）。
- **简答要点**：
  - 受控：`value` + `onChange`，值在 React state。
  - 非受控：`defaultValue` + `ref`，值在 DOM。
  - 文件上传、富文本、偶发读取值时常用非受控；多数业务表单用受控（好校验、好联动）。
- **本项目对照**：搜 `@interview Q4` → `src/pages/manage/companycase/index.tsx`。

### Q5. 列表为什么要写 key？用 index 当 key 有什么问题？【必会】

- **考察点**：调和 / 身份识别。
- **简答要点**：
  - key 帮 React 识别「是不是同一个节点」。
  - 列表会增删排序时，用 index 容易错位（状态串台、动画错乱）。
  - 稳定业务 id 更好；纯静态列表用 index 勉强可接受。
- **本项目对照**：搜 `@interview Q5` → `SessionSidebar.tsx`（`key={session.id}`）。

### Q6. React 事件和原生 DOM 事件有什么不同？【必会】

- **考察点**：合成事件概念。
- **简答要点**：
  - React 用合成事件（SyntheticEvent）统一跨浏览器行为。
  - 事件多挂在根节点上做委托（React 17+ 挂到应用根）。
  - 在 handler 里直接写业务；需要原生能力时用 `e.nativeEvent`。
- **本项目对照**：搜 `@interview Q6` → `src/pages/classification/index.tsx`。

### Q7. 条件渲染常见写法有哪些？要注意什么？【必会】

- **考察点**：渲染陷阱。
- **简答要点**：
  - `&&`、三元、提前 `return`、抽子组件。
  - `count && <Comp />` 在 `count===0` 时会渲染 `0`（坑）。
  - 复杂分支优先提前 return，可读性更好。
- **本项目对照**：搜 `@interview Q7` → `router/index.tsx`（`Navigate`）+ `ChatPanel` 空态。

### Q8. 函数组件和类组件现在怎么选？【必会】

- **考察点**：时代背景。
- **简答要点**：
  - 新代码默认函数组件 + Hooks。
  - 类组件仍可能出现在 Error Boundary（Hooks 版边界能力曾不足）。
  - 面试别说「类组件过时所以不会」——边界场景要知道。
- **本项目对照**：搜 `@interview Q8` → `RootErrorBoundary.tsx` / `Chat/ErrorBoundary.tsx`。

### Q9. 虚拟 DOM 是什么？一定比直接操作 DOM 快吗？【必会】

- **考察点**：别背「一定更快」。
- **简答要点**：
  - 用 JS 对象描述 UI，diff 后尽量少改真实 DOM。
  - 价值更多是：声明式、跨平台、批量更新、可预测。
  - 简单改一两个节点，直接操作 DOM 可能更快；复杂 UI 用 React 更划算。
- **本项目对照**：搜 `@interview Q9` → `useChatStore.ts`（节流 + 对照虚拟列表）。

### Q10. 什么情况下组件会重新渲染？【必会】

- **考察点**：性能入门。
- **简答要点**：
  - 自身 state 变；父重渲染导致子默认也重渲染；context 值变；订阅的 store 选中切片变。
  - props「看起来一样」但引用变了，子也会渲染（除非 memo 且浅比较通过）。
- **本项目对照**：搜 `@interview Q10` → `ChatPanel.tsx`（`useShallow`）+ `ChatMessageItem` memo。

### Q11. React 里如何做基础样式组织？【必会】

- **考察点**：工程常识。
- **简答要点**：
  - 中后台常见：组件库主题 + Less/CSS Modules + 少量全局样式。
  - 优先用设计 token / 组件库能力，少写魔法数字。
  - 布局间距、状态色要统一，别每个页面一套。
- **本项目对照**：搜 `@interview Q11` → `src/main.tsx`（全局 less 入口）。

### Q12. TypeScript 在 React 里最常见要写哪些类型？【必会】

- **考察点**：中台 TS 基本功。
- **简答要点**：
  - 组件 props 接口；事件类型（`ChangeEvent`、`MouseEvent`）。
  - API 响应类型；泛型 hooks（如 `useDebounce<T>`、`useTablePage<T,S>`）。
  - 少用 `any`；路由/菜单动态数据可用收窄类型或 zod 校验（加分）。
- **本项目对照**：搜 `@interview Q12` → `useDebounce.ts` / `useTablePage.ts` / `types/chat.ts`。

---

## L2 Hooks 与组件设计

### Q13. Hooks 使用规则有哪些？为什么？【必会】

- **考察点**：硬规则。
- **简答要点**：
  - 只在函数组件顶层 / 自定义 Hook 调用。
  - 不要放在条件、循环、嵌套函数里（保证调用顺序稳定）。
  - 自定义 Hook 以 `use` 开头，可复用状态逻辑。
- **本项目对照**：搜 `@interview Q13` → `src/router/index.tsx`（`RequireAuth`）。

### Q14. `useState` 的更新是同步改值吗？批量更新了解吗？【必会】

- **考察点**：异步观感 / 批处理。
- **简答要点**：
  - `setState` 后当前函数里立刻读 state 仍是旧值。
  - React 18 事件/异步里更多自动批处理，减少渲染次数。
  - 依赖旧值用函数式更新：`setX(v => v+1)`。
- **本项目对照**：搜 `@interview Q14` → `src/hooks/useTablePage.ts`。

### Q15. `useEffect` 和 `useLayoutEffect` 区别？【必会】

- **考察点**：时机。
- **简答要点**：
  - `useEffect`：绘后异步，适合请求、订阅、日志。
  - `useLayoutEffect`：DOM 更新后、浏览器绘前同步，适合量 DOM、防闪烁。
  - 默认用 `useEffect`，真有布局抖动再上 layout。
- **本项目对照**：搜 `@interview Q15` → `manage/allcase/index.tsx` + `RequireAuth` effect。

### Q16. `useEffect` 依赖数组怎么写？漏依赖会怎样？【必会】

- **考察点**：闭包与过期值。
- **简答要点**：
  - 用到的 props/state/函数应进依赖（或证明稳定）。
  - 漏依赖：闭包拿到旧值，表现为「偶发错数据」。
  - 无限循环：依赖里放了每次新引用的对象/函数。
- **本项目对照**：搜 `@interview Q16` → `useDebounce.ts` + `RequireAuth` effect 依赖。

### Q17. `useEffect` 清理函数做什么？【必会】

- **考察点**：防泄漏。
- **简答要点**：
  - 清定时器、取消订阅、abort 请求、移除监听。
  - 组件卸载或依赖变化重跑前会先执行 cleanup。
- **本项目对照**：搜 `@interview Q17` → `useDebounce.ts` cleanup；SSE 见 `useChatStore` Abort。

### Q18. `useRef` 有哪些常见用途？【必会】

- **考察点**：可变盒子。
- **简答要点**：
  - 拿 DOM；存不触发渲染的可变值（定时器 id、上次数、最新 props）。
  - 改 `ref.current` 不重渲染。
  - 可用来规避「闭包过期」：始终读 `ref.current`。
- **本项目对照**：搜 `@interview Q18` → `useTablePage`（`searchParamsRef`）+ `ChatPanel`（`virtuosoRef`）。

### Q19. `useMemo` / `useCallback` 什么时候用？什么时候别用？【必会 / 加分】

- **考察点**：别迷信优化。
- **简答要点**：
  - 贵计算、保持引用稳定传给 memo 子组件、依赖列表稳定时用。
  - 简单计算加 memo 可能更慢、更难读。
  - 先定位重渲染，再优化；不是每个函数都 `useCallback`。
- **本项目对照**：搜 `@interview Q19` → `ChatPanel.tsx`；`allcase` / `synchronizedCases` 演示。

### Q20. `useContext` 解决什么问题？有什么缺点？【必会】

- **考察点**：跨层传参。
- **简答要点**：
  - 避免一层层 props drilling。
  - Provider value 引用变 → 所有消费者重渲染。
  - 高频变化数据更适合状态库（Zustand/Redux）或拆 context。
- **本项目对照**：搜 `@interview Q20` → `src/pages/ajtj/themeContext.ts` + `ajtj/index.tsx`。

### Q21. 自定义 Hook 怎么设计才算「好」？【必会】

- **考察点**：复用边界。
- **简答要点**：
  - 封装「有状态的行为」，不是随便抽函数。
  - 输入输出清晰；副作用可清理；可单测。
  - 别把 UI 和业务糊进一个超级 hook。
- **本项目对照**：搜 `@interview Q21` → `useDebounce.ts` / `useTablePage.ts`（含 `*.test.ts`）。

### Q22. 什么是闭包陷阱？举一个中后台例子。【必会】

- **考察点**：实战 bug。
- **简答要点**：
  - effect / 异步回调捕获了旧 state。
  - 列表翻页时用旧的搜索条件；定时器里读到旧 count。
  - 解法：函数式更新、`ref` 存最新值、补全依赖、abort 过期请求。
- **本项目对照**：搜 `@interview Q22` → `src/hooks/useTablePage.ts`（`searchParamsRef`）。

### Q23. 如何自己实现一个 `useDebounce`？【必会】

- **考察点**：hooks 手写题。
- **简答要点**：
  - state 存防抖后的值；`useEffect` 里 `setTimeout`；cleanup `clearTimeout`。
  - 搜索框、resize、滚动常用。
- **本项目对照**：搜 `@interview Q23` → `useDebounce.ts` + `companyajtj/index.tsx`。

### Q24. 子组件何时该用 `React.memo`？【加分】

- **考察点**：优化策略。
- **简答要点**：
  - 渲染贵、props 多数时候不变、父更新频繁。
  - props 每次新对象/新函数 → memo 失效。
  - 要配合稳定回调与精简 props。
- **本项目对照**：搜 `@interview Q24` → `ChatMessageItem` / `MarkdownRenderer` / `SessionItem` / `czfTable`。

---

## L3 中后台工程化（对齐 JD 核心）

### Q25. 中后台前端一般怎么分层？【必会】

- **考察点**：架构表达。
- **简答要点**：
  - `pages`：路由页面编排。
  - `components`：通用 UI。
  - `features`：业务域（页面+组件+api）。
  - `hooks` / `store` / `api` / `utils`：横切能力。
  - 原则：页面薄、业务内聚、API 与 UI 解耦。
- **本项目对照**：搜 `@interview Q25` → `features/rag/components/RagShell.tsx`（分层总览）。

### Q26. 为什么路由要懒加载？怎么做？【必会】

- **考察点**：首屏与分包。
- **简答要点**：
  - 减少首包，按需加载页面。
  - `React.lazy` + `Suspense`；Vite 下配合动态 `import` / `import.meta.glob`。
  - 要有 Loading 占位，失败要有兜底。
- **本项目对照**：搜 `@interview Q26` → `src/router/index.tsx`（`import.meta.glob` + `lazy`）。

### Q27. 后端下发菜单 / 动态路由怎么做？风险是什么？【必会 / 加分】

- **考察点**：ToB 标配。
- **简答要点**：
  - 登录后拉菜单树 → 映射到组件 → 注入路由 / 侧边栏。
  - 组件映射要用白名单，禁止后端随便指定任意模块路径执行。
  - 未匹配组件要占位，避免白屏。
- **本项目对照**：搜 `@interview Q27` → `useAsyncRouterStore.ts` + `DynamicRoutes` + `Layout.tsx`。

### Q28. 登录鉴权在前端怎么做才算基本合格？【必会】

- **考察点**：安全意识（前端只能做「门禁」）。
- **简答要点**：
  - 路由守卫看 token；无 token 跳登录。
  - URL 带 token 要落到本地并尽快从地址栏清掉，防泄露。
  - 真正权限以后端为准；前端隐藏按钮只是体验，不是安全边界。
- **本项目对照**：搜 `@interview Q28` → `RequireAuth`（token 落地并 `replace` 清 query）。

### Q29. 列表页（Form + Table）你的标准套路是什么？【必会】

- **考察点**：中后台日常产能。
- **简答要点**：
  - 搜索表单、分页、loading、空态、错误提示。
  - 搜索重置到第 1 页；翻页保留搜索条件。
  - 请求可取消或忽略过期响应，防竞态。
- **本项目对照**：搜 `@interview Q29` → `useTablePage.ts` + `classification/index.tsx`。

### Q30. 讲一下你封装的 `useTablePage` 解决了什么。【必会·项目】

- **考察点**：抽象能力。
- **简答要点**：
  - 统一 loading / dataSource / pagination。
  - `searchParamsRef` 缓存条件，翻页不丢、少闭包坑。
  - `request(page,size,params)` 不依赖「尚未更新的 state」。
- **本项目对照**：搜 `@interview Q30` → `src/hooks/useTablePage.ts`（建议能默写核心思路）。

### Q31. 本地 state、Context、Zustand、Redux 怎么选？【必会】

- **考察点**：状态选型（JD 明确考）。
- **简答要点**：
  - 单组件/父子：`useState`。
  - 小范围跨层、低频：Context。
  - 中大型客户端状态、要选择器/少 boilerplate：Zustand。
  - 强规范、时间旅行、复杂异步流水线、团队已有基建：Redux Toolkit。
  - 服务端缓存（列表/详情）更适合 React Query（见附录 B）。
- **本项目对照**：搜 `@interview Q31` → `useChatStore` / `userSlice` / `ajtj/themeContext`。

### Q32. 为什么项目里同时有 Redux 和 Zustand？怎么跟面试官解释？【加分·项目】

- **考察点**：诚实 + 收敛思路。
- **简答要点**：
  - 学习/演进过程中两套并存；聊天这种高频局部更新用 Zustand 更轻。
  - 用户/配置等可放 RTK，或逐步收敛到一种。
  - 收敛原则：按「服务端状态 / 客户端状态 / 页面状态」划分，避免双写。
- **本项目对照**：搜 `@interview Q32` → `store/index.ts` + `useChatStore.ts` + `userSlice.ts`。

### Q33. Ant Design 二次封装你怎么做？【必会】

- **考察点**：组件复用（JD）。
- **简答要点**：
  - 包一层统一：尺寸、权限、loading、确认弹窗、错误提示。
  - 不要为了封装而封装；有 3 次以上重复再抽。
  - 保持 antd API 可透传（`...rest`），避免堵死扩展。
- **本项目对照**：搜 `@interview Q33` → `src/components/jatButton.tsx`。

### Q34. 中后台交互反馈你一般会做哪些？【必会】（JD：状态反馈）

- **考察点**：产品感 / UX。
- **简答要点**：
  - 加载：按钮 loading、表格 spinning、骨架屏。
  - 结果：成功/失败 message；删除二次确认。
  - 空态与无权限态；防重复提交。
  - 长任务给进度或可取消。
- **本项目对照**：搜 `@interview Q34` → `jatButton` 确认；表格 loading；聊天流式/边界。

### Q35. 前端工程化你能讲哪些点？【必会】（JD：Vite/Webpack）

- **考察点**：工具链。
- **简答要点**：
  - 开发：Vite 快（原生 ESM）；生产构建压缩、拆包、hash。
  - 规范：ESLint、TS、别名 `@`、环境变量。
  - 质量：单测（Vitest）、错误边界、基础监控上报。
- **本项目对照**：搜 `@interview Q35` → `vite.config.ts` / `eslint.config.js` / `reportClientError.ts`。

### Q36. 如何保证组件可维护、可扩展？【加分】（JD）

- **考察点**：设计原则。
- **简答要点**：
  - 单一职责；容器/展示分离；配置驱动列与表单项。
  - 类型约束 props；避免上帝组件。
  - 复杂功能用 feature 目录收拢（如 RAG）。
- **本项目对照**：搜 `@interview Q36` → `features/rag/components/RagShell.tsx`。

---

## L4 性能与复杂交互

### Q37. 怎么排查 React 性能问题？【加分】

- **考察点**：方法论。
- **简答要点**：
  - React DevTools Profiler 看 commit 耗时与火焰。
  - 先找「谁在无意义重渲染」，再谈 memo/虚拟列表。
  - 网络与主线程长任务分开看（Performance 面板）。
- **本项目对照**：搜 `@interview Q37` → `useChatStore.ts`（`throttledFlush` / 流式场景）。

### Q38. 虚拟列表解决什么？有什么代价？【必会 / 加分】

- **考察点**：长列表。
- **简答要点**：
  - 只渲染可视区附近 DOM，降低节点数。
  - 代价：滚动还原、动态高度、锚点、无障碍更复杂。
  - 消息流还要处理「是否贴底跟随」。
- **本项目对照**：搜 `@interview Q38` → `ChatPanel.tsx`（Virtuoso + `followOutput`）。

### Q39. 流式输出（SSE）时 UI 如何避免卡顿？【加分·项目】

- **考察点**：高频 setState。
- **简答要点**：
  - 不要每个 token 都强制整页同步渲染。
  - 合并更新：`throttledFlush` / `rAF`。
  - 列表虚拟化；重型块（Markdown/图表）隔离与 memo。
- **本项目对照**：搜 `@interview Q39` → `useChatStore`（`throttledFlush`）+ `consumeChatSSE`。

### Q40. Error Boundary 能捕什么、不能捕什么？【必会】

- **考察点**：稳定性。
- **简答要点**：
  - 能捕：子组件渲染期/生命周期错误。
  - 不能捕：事件处理、异步、SSR、自身错误（需另处理）。
  - 局部边界可避免「一块 Markdown 炸全站」。
- **本项目对照**：搜 `@interview Q40` → `RootErrorBoundary` / `MarkdownErrorBoundary`。

### Q41. 为什么要把 Markdown / Mermaid / ECharts 隔离渲染？【加分】

- **考察点**：故障域隔离。
- **简答要点**：
  - 第三方渲染易抛错；隔离开有 fallback。
  - 图表按需注册模块，减小首包。
  - 流式未完成的内容要做 sanitize / 降级。
- **本项目对照**：搜 `@interview Q41` → Markdown / Mermaid / Chart / `sanitizeStreamingMarkdown`。

### Q42. `React.memo` 失效的常见原因？【加分】

- **考察点**：真会优化。
- **简答要点**：
  - 每次传入内联对象/数组/函数。
  - children 不稳定。
  - 上下文变化导致必须更新。
- **本项目对照**：搜 `@interview Q42` → `SessionSidebar.tsx` 注释 + `ChatMessageItem` props。

### Q43. 大量重渲染时，除了 memo 还能做什么？【加分】

- **考察点**：手段清单。
- **简答要点**：
  - 状态下沉/上移；拆分组件；选择器精细订阅。
  - 虚拟列表；防抖节流；`startTransition` 降低优先级（见附录 B）。
  - 列表 key 稳定；避免在 render 里创建重对象。
- **本项目对照**：搜 `@interview Q43` → `useChatStore` 节流 + Virtuoso + 精细订阅。

### Q44. 请求竞态（先发后至）怎么处理？【必会】

- **考察点**：列表/搜索常见 bug。
- **简答要点**：
  - `AbortController` 取消上一次；或序号 token 丢弃过期响应。
  - 搜索输入防抖，减少并发。
- **本项目对照**：搜 `@interview Q44` → `useChatStore` Abort Map + `useDebounce`。

---

## L5 压轴 + JD 加分

### Q45. 详细讲讲你的 SSE 聊天链路。【深挖·项目】

- **考察点**：复杂模块端到端。
- **简答要点（按序说）**：
  1. UI 触发 `sendMessage`（`useChatStore`）。
  2. `fetch` 拉流（`chatFetch` / `chat` api）。
  3. `consumeChatSSE` 解析事件（文本/表格/图表/结束/错误）。
  4. 节流 flush 到 store，消息列表虚拟滚动展示。
  5. 支持 abort、暂停续传、多会话并发。
- **本项目对照**：搜 `@interview Q45` → `consumeChatSSE.ts` + `useChatStore.ts` + `ChatPanel.tsx`。

### Q46. 消息分支 / 历史版本为什么难？你怎么做的？【深挖】

- **考察点**：数据结构。
- **简答要点**：
  - 聊天不是纯数组，可能是树（编辑重答产生分支）。
  - 需要当前可见路径、版本切换、历史还原。
  - UI 与存储结构分离，纯函数处理分支更易测。
- **本项目对照**：搜 `@interview Q46` → `chatBranch.ts` + `chatHistory.ts`。

### Q47. 如果让你把 Redux + Zustand 收敛，方案是什么？【深挖】

- **考察点**：架构决策。
- **简答要点**：
  - 客户端 UI 状态 → Zustand；或团队统一 RTK。
  - 服务端数据 → React Query。
  - 制定规范：新模块禁止双写；旧模块按域迁移。
- **本项目对照**：搜 `@interview Q47` → `store/index.ts`（双库并存与收敛原则注释）。

### Q48. `features/rag` 这种目录相对 `pages` 散落，好处是什么？【加分】

- **考察点**：模块化。
- **简答要点**：
  - 按业务域聚合页面、组件、api，改动内聚。
  - 嵌套路由 + Shell（健康检查/布局）清晰。
  - 便于以后拆包或权限隔离。
- **本项目对照**：搜 `@interview Q48` → `src/features/rag/`（`RagShell` 等）。

### Q49. 遇到「不合理需求」你怎么从用户视角判断？【加分】（JD 原文）

- **考察点**：产品思维。
- **简答要点**：
  - 问目标：用户要完成什么任务，不是要什么控件。
  - 看成本：多 3 次点击、易误操作、信息噪音。
  - 给替代方案：同样目标的更短路径，并说明风险数据（误删率、学习成本）。
  - 例：删除无确认、大表无筛选却要一次加载全部。
- **本项目对照**：搜 `@interview Q49` → `jatButton` 二次确认；表格分页（非一次拉全量）。

### Q50. 你怎么用 Cursor / AI 提升 React 开发效率？【必会·JD】

- **考察点**：AI 协作（本 JD 很看重）。
- **简答要点**：
  - 需求拆解：先让 AI 列页面状态、接口、边界情况。
  - 实现：给约束（组件库、目录、禁止乱加依赖）。
  - 重构：要求「小步、可测、对照现有 pattern」。
  - 修 bug：贴最小复现 + 期望/实际；让 AI 先定位再改。
  - 人审：类型、权限、竞态、无障碍必须自己过一眼。
- **本项目对照**：搜 `@interview Q50` → `useTablePage.test.ts` / `consumeChatSSE.test.ts`（结合真实经历口述）。

### Q51. MCP 是什么？和 React 中后台开发有什么关系？【加分·JD】

- **考察点**：JD 标签含 React Cursor MCP。
- **简答要点**：
  - MCP（Model Context Protocol）：让 AI 工具安全调用外部能力（文档、仓库、浏览器、内部 API）。
  - 开发流：查设计稿/接口文档、跑页面快照、读报错日志、提交前检查。
  - 价值：减少幻觉、让 AI「看到」真实项目上下文。
  - 注意：密钥与生产写操作要权限隔离。
- **本项目对照**：搜 `@interview Q51` → 测例旁注；结合 Cursor/MCP 改本仓库经历口述。

### Q52. 数据可视化在中后台要注意什么？【加分】（JD：可视化）

- **考察点**：ECharts 实践。
- **简答要点**：
  - 按需注册图表模块；大数据抽样/聚合。
  - 加载与空数据态；主题色跟设计系统。
  - 流式场景先骨架，数据到齐再渲染。
- **本项目对照**：搜 `@interview Q52` → `DataChartRenderer.tsx` + `pages/drjl/index.tsx`。

---

## 附录 A：本项目 10 个「请你讲这段代码」

面试官式提问。每题练 **1 分钟版 + 3 分钟版**。

| # | 文件 | 你可以怎么讲 |
|---|------|----------------|
| 1 | `src/router/index.tsx` | 鉴权守卫、URL token 落地并清理、`import.meta.glob` 动态懒加载路由 |
| 2 | `src/store/useAsyncRouterStore.ts` + `Layout.tsx` | 后端菜单 → 侧边栏 → `Outlet` 的中后台壳 |
| 3 | `src/hooks/useTablePage.ts` + `pages/classification/index.tsx` | 列表页抽象；`ref` 抗闭包；搜索与翻页 |
| 4 | `src/hooks/useDebounce.ts` + `pages/companyajtj/index.tsx` | 自定义 Hook + cleanup；搜索防抖 |
| 5 | `src/pages/ajtj/*` | Context 跨层传主题；对比 props drilling / Zustand |
| 6 | `src/store/modules/userSlice.ts` + `synchronizedCases` | RTK `createAsyncThunk`、loading/error、memo 子组件 |
| 7 | `src/store/useChatStore.ts` | 多会话 SSE、AbortController Map、节流 flush、暂停续传 |
| 8 | `src/utils/consumeChatSSE.ts` | ReadableStream 解析、增量块、结束/中断语义 |
| 9 | `src/components/Chat/ChatPanel.tsx` | Virtuoso、贴底跟随、Zustand 细粒度订阅 |
| 10 | `src/components/Chat/MarkdownRenderer.tsx` + `ErrorBoundary.tsx` | memo + 局部错误边界，避免一块内容拖垮整页 |

**口述模板（建议背结构）：**

1. 背景问题是什么？  
2. 我选了什么方案，备选是什么？  
3. 关键实现点（1–2 个即可）？  
4. 踩过什么坑，怎么验证（测试/手动）？

---

## 附录 B：弱项补强话术（仓库体现少，但 JD 可能问）

> 目标：现场不空白。诚实说「项目里还没上，但我知道怎么用」。

### B1. React Query / SWR（服务端状态）

- 列表/详情用 React Query 管缓存、重试、失效（`invalidateQueries`）。
- 乐观更新适合作状态切换；与 Zustand 分工：服务器数据 vs 客户端 UI 状态。
- 我目前列表是手写 `useTablePage`，下一步可以接到 Query 统一缓存。

### B2. 按钮级 RBAC

- 路由级鉴权只是第一层；按钮/字段要用权限码控制显示与禁用。
- 权限数据后端下发；前端做映射组件（如 `<Auth code="case:delete">`）。
- 安全仍以后端鉴权为准。

### B3. 复杂 CRUD（校验 / 上传 / 导出）

- 表单：antd Form 规则 + 必要时 zod。
- 上传：分片/断点、进度、失败重试；文件类型与大小校验。
- 导出：长任务异步化，轮询或 websocket 通知下载。

### B4. `useTransition` / `useDeferredValue`

- 把不紧急更新标为 transition，保输入流畅。
- 搜索大数据时：输入紧急，列表过滤可 deferred。
- 我目前聊天场景用节流 + 虚拟列表；大过滤列表可再上 transition。

### B5. 设计系统与 a11y

- 间距/色板/字号跟 token；少散落魔法数。
- 键盘可达、焦点可见、按钮有可访问名；弹层焦点陷阱。
- 中后台也要关注：表格读屏、表单错误关联。

---

## 附录 C：3 天速记路线

### Day 1 — L1 + L2（打地基）

- 过完 Q1–Q24，每题能不看答案说 30 秒。
- 手写默记：`useDebounce`、受控/非受控、Hooks 规则、`useEffect` cleanup。
- 打开并跑通：`companycase`、`ajtj`、`companyajtj`。

### Day 2 — L3 + 项目故事

- 过完 Q25–Q36。
- 精读：`router/index.tsx`、`useTablePage.ts`、`userSlice.ts`、`Layout.tsx`。
- 准备 3 个故事（各 3 分钟）：动态路由、表格 Hook、状态选型（Redux vs Zustand）。

### Day 3 — L4 + L5 + 模拟口述

- 过完 Q37–Q52 + 附录 A 十问。
- 精读：`useChatStore`（send/abort/throttle）、`consumeChatSSE`、`ChatPanel`。
- 模拟面试：对着附录 A 计时讲；再练 AI/MCP、不合理需求各 1 分钟。
- 扫附录 B，确保弱项有话术。

---

## 附录 D：临场速查（30 秒自我介绍技术段）

> 可按真实情况改数字。

「我最近用 React18 + TypeScript + Vite 做中后台与 AI 对话相关页面。中后台侧重动态路由菜单、Ant Design 的 Form/Table 列表抽象（自定义 `useTablePage`），状态上用过 Redux Toolkit 和 Zustand。复杂点是 SSE 流式聊天：自己解析流、节流更新、虚拟列表和局部 Error Boundary。开发上重度使用 Cursor 做需求拆解、重构和补测试，关注可维护性和交互反馈。」

---

## 题目索引（按优先级）

| 优先级 | 题号 |
|--------|------|
| 一面必会 | Q1–Q18, Q21–Q23, Q25–Q31, Q33–Q35, Q40, Q44, Q50 |
| 二面加分 | Q19–Q20, Q24, Q27, Q32, Q36–Q39, Q41–Q43, Q48–Q49, Q51–Q52 |
| 深挖压轴 | Q45–Q47, 附录 A 全套 |

加油：先保证 **必会题不卡壳**，再用 **SSE 聊天 + 动态路由** 两条项目线拉分。
