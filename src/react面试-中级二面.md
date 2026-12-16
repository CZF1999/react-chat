# React 面试口述提纲（中级二面）

二面考「权衡与落地」：为什么选这个方案、线上怎么排障、怎么拆到可维护。一面概念默认已过；这里不重复定义，只讲场景与边界。

---

## 1. 开场定位

- 一面：Hooks / 通信 / Fiber 是什么
- 二面：卡了怎么查、状态怎么选、页面怎么拆、请求竞态怎么收
- 答法结构：结论 → 取舍理由 → 项目里怎么落地 → 边界/反例

口述：二面不背概念，讲权衡、排查链路和可维护拆分。

---

## 2. 性能与重渲染

触发重渲染（先确认「该不该少渲染」）：

- 自身 state 变
- 父重渲染且传了新 props（引用常变也算）
- 消费的 Context value 变

排查链路（先量再优）：

1. React DevTools Profiler：看谁在 commit、耗时在哪
2. 确认是「渲染次数多」还是「单次渲染贵」（大列表 / 重计算）
3. 再决定：拆组件、稳定 props、memo、虚拟列表、并发降优

`React.memo` 何时无效：

- 内联 `style={{}}` / `onClick={() => {}}` / 内联对象每次新引用
- 子组件内部自己有高频 state，父优化帮不上
- Context 在 memo 子树内部被消费，Provider 一变照样更新

列表优化思路：

- 稳定 `key`（业务 id）；增删重排别用 index
- 长列表：虚拟滚动（只渲染可视区）
- 筛选/排序贵：计算放 `useMemo`，或把输入标成 transition / deferred

口述：先 Profiler 定位，再谈 memo；引用不稳 memo 白包，长列表优先虚拟化。

---

## 3. 并发与 Suspense

`useTransition`：

- 把「不紧急」的 state 更新包进 `startTransition`
- 适合：Tab 切换后的大列表、筛选结果刷新——输入框保持跟手，结果慢慢来
- 返回 `isPending` 可做轻量加载态

`useDeferredValue`：

- 对已有 value 做延迟派生（常用于把父传入的 keyword 延后给重子树）
- 适合：受控输入立刻更新 UI，重型展示跟 deferred 值

怎么选：

- 你能控制那次 `setState` → 优先 `useTransition`
- 值来自 props / 外部，你只能「用慢一点的副本」→ `useDeferredValue`

Suspense 边界：

- `lazy` 路由/面板外包一层 fallback（Loading）
- 边界宜靠近懒加载单元，避免整页白屏；失败要有 Error Boundary 兜底
- 数据 Suspense（如配合库）与代码拆分是两类问题，别混成一句「包一下就行」

口述：交互保跟手用 transition/deferred；lazy 必有 Suspense，失败再用 Error Boundary。

---

## 4. 状态架构选型

按「范围 × 更新频率 × 是否服务端数据」选型：

| 场景 | 倾向 |
|------|------|
| 单组件 / 最近父子表单 | `useState` / 提升到公共父 |
| 小范围跨层、低频（主题、locale） | Context（value 要稳定，更新面别太大） |
| 中大型客户端状态（会话列表、UI 草稿） | Zustand（轻、选择器好用） |
| 强规范 / 复杂异步流水线 / 团队基建 | Redux Toolkit |
| 服务端列表 / 详情 / 缓存失效 | React Query / SWR（别硬塞客户端 store） |

原则：

- 服务端状态 ≠ 客户端全局 store；缓存、重试、过期交给请求库
- Context 不是全局状态方案：一变，所有消费者重渲染
- 能本地就本地；上全局要说清「谁写、谁读、生命周期」

口述：按范围与频率选型；服务端缓存用 RQ/SWR，别往 Zustand/Redux 里堆接口数据。

---

## 5. 请求与竞态

典型坑：快速翻页/连搜，后发先至，UI 显示旧响应。

常用收法：

- `AbortController`：新请求前 abort 旧请求；cleanup / 卸载时 abort
- 序号 / 世代 token：只应用「当前世代」的响应，过期直接丢
- 搜索条件放 ref（如 `searchParamsRef`）：effect/回调里读最新条件，避免闭包旧 keyword

列表页「搜 + 分页」套路：

1. 搜索变更 → 重置到第 1 页再拉
2. 分页变更 → 用当前搜索条件拉
3. loading / empty / error 三态齐全
4. 封装成 `useTablePage` 一类 hook：页面只编排 UI

口述：竞态用 abort 或丢弃过期响应；列表搜分页条件用 ref 保最新，页面薄、逻辑进 hook。

---

## 6. 工程化场景

分层（页面薄、业务内聚）：

- `pages/`：路由级编排，少写业务细节
- `features/<域>/`：页面片段 + 组件 + api 内聚
- `components/`：通用 UI
- `hooks/` / `store/` / `api/` / `utils/`：横切能力
- 原则：API 不写死在 JSX；页面不堆 200 行 effect

路由懒加载：

- `React.lazy` + 动态 `import`；Vite 可 `import.meta.glob`
- 必有 Loading；失败 Error Boundary / 错误页

鉴权门禁：

- URL token → 写入本地 → `replace` 清 query（避免 token 留在历史）
- 无 token → 重定向登录；有 token → 放行子路由
- 权限与「是否登录」分开讲：登录门禁 vs 菜单/按钮级鉴权

质量与基建：

- Vite：开发 ESM 快；生产压缩、拆包、hash
- ESLint + TS + 路径别名：低级错误挡在合并前
- 关键测测纯逻辑 hook/utils；Error Boundary 防白屏 + 错误上报

口述：pages 薄、feature 内聚；lazy+门禁+边界；Vite/规范/单测/上报一条龙。

---

## 7. 可维护性

反模式：上帝组件——搜索 + 表格 + 抽屉 + 权限 + 请求全在一个文件。

推荐拆法：

- 容器负责数据与副作用；展示组件只吃 props 渲染
- 列 / 表单项配置驱动（改配置不改大段 JSX）
- 复杂域收进 `features/xxx`，对外暴露少量入口
- props 用类型约束；公共逻辑抽 hook，UI 别复制粘贴三份

口述：单一职责、容器/展示分离、配置驱动列；复杂域进 feature，杜绝上帝组件。

---

## 8. 常追问口述

1. **闭包旧值**：`useEffect(..., [])` 里的异步/定时器捕获首次 state。解法：函数式 `setState`、`ref` 存最新、补依赖、请求 abort。
2. **自定义 Hook 边界**：抽「有状态的复用逻辑」，返回数据与动作；别把 JSX 塞进 hook；命名 `useXxx`；遵守 Hooks 规则。
3. **SSR / CSR（提纲）**：SSR 首屏 HTML 利于 SEO/首屏；注意 hydration 不一致（服务端/客户端首渲必须同构）；`useEffect` 只在客户端跑；鉴权/个性化常 CSR 或流水线里处理。
4. **何时不该优化**：无测量就上 memo/虚拟列表是噪音；先保证正确与结构清晰，热点再优化。
5. **项目深挖话术模板**：
   - 背景：业务目标与约束（列表量级、权限、包体）
   - 方案：为什么选 A 不选 B（一句话权衡）
   - 落地：目录怎么拆、关键路径、坑怎么收（竞态/闭包/门禁）
   - 结果：可维护性或性能上可感知的变化
   - 反思：若重做会改哪一点

口述：闭包用 ref/函数式/abort；hook 只抽逻辑；深挖按背景-方案-落地-结果-反思讲。
